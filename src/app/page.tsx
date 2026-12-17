import { FundoAurora } from "@/components/ui/FundoAurora";
import { Painel } from "./painel";

export default function Home() {
  return (
    <main className="relative min-h-full flex-1">
      <FundoAurora />
      <Painel />
    </main>
  );
}
