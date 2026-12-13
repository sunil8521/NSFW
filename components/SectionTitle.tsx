export default function SectionTitle({
  children,
  as: Tag = "h2",
}: {
  children: React.ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div className="flex items-center gap-4">
      <Tag className="text-lg sm:text-xl font-extrabold uppercase tracking-wider text-white font-display">
        {children}
      </Tag>
      <div className="h-[2px] flex-1 bg-gradient-to-r from-accent/60 to-transparent rounded-full" />
    </div>
  );
}
