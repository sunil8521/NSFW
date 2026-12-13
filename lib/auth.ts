import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { nextCookies } from "better-auth/next-js";
import { ObjectId } from "mongodb";
import { generateAdultAlias } from "@/lib/alias-generator";
import { mongoClient, mongoDb } from "@/lib/mongodb";

export const auth = betterAuth({
  database: mongodbAdapter(mongoDb, {
    client: mongoClient,
  }),
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      overrideUserInfoOnSignIn: false,
      mapProfileToUser: () => ({
        name: generateAdultAlias(),
        image: undefined,
      }),
    },
  },
  user: {
    additionalFields: {
      u: {
        type: "number",
        defaultValue: 0,
        input: false,
      },
      banned: {
        type: "boolean",
        defaultValue: false,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
          const isOwner = Boolean(
            adminEmail && user.email?.trim().toLowerCase() === adminEmail,
          );
          const alias = generateAdultAlias();
          return {
            data: {
              ...user,
              name: alias,
              image: null,
              ...(isOwner ? { u: 1 } : {}),
            },
          };
        },
      },
      update: {
        before: async (userData) => ({
          data: {
            ...userData,
            image: null,
          },
        }),
      },
    },
    session: {
      create: {
        before: async (session) => {
          const uid = session.userId;
          const idCandidates: (string | ObjectId)[] = [uid];
          if (typeof uid === "string" && /^[0-9a-fA-F]{24}$/.test(uid)) {
            idCandidates.push(new ObjectId(uid));
          }

          const dbUser = await mongoDb.collection("user").findOne(
            { _id: { $in: idCandidates as never[] } },
            { projection: { banned: 1, banReason: 1, email: 1, u: 1 } },
          );

          if (dbUser?.banned) {
            throw new APIError("FORBIDDEN", {
              code: "USER_BANNED",
              message: dbUser.banReason
                ? `banned:${String(dbUser.banReason)}`
                : "banned",
            });
          }

          const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
          if (
            dbUser &&
            dbUser.u !== 1 &&
            adminEmail &&
            typeof dbUser.email === "string" &&
            dbUser.email.toLowerCase() === adminEmail
          ) {
            await mongoDb
              .collection("user")
              .updateOne({ _id: dbUser._id }, { $set: { u: 1 } });
          }
        },
      },
    },
  },
  onAPIError: {
    errorURL: "/sign-in",
  },
  advanced: {
    database: {
      joins: true,
    },
  },
  plugins: [nextCookies()],
});
