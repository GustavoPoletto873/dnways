/** Fundo da página: malha de pontos + manchas de luz que se movem devagar. Só CSS. */
export function FundoAurora() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="fundo-pontos absolute inset-0 [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,black,transparent)]" />
      <div className="animate-aurora-a absolute -top-48 left-[8%] size-[38rem] rounded-full bg-emerald-300/25 blur-3xl" />
      <div className="animate-aurora-b absolute -top-32 right-[4%] size-[32rem] rounded-full bg-teal-200/35 blur-3xl" />
      <div className="animate-aurora-a absolute top-[45%] -left-48 size-[30rem] rounded-full bg-sky-200/20 blur-3xl [animation-delay:-9s]" />
      <div className="animate-aurora-b absolute -right-40 bottom-[-10rem] size-[28rem] rounded-full bg-emerald-200/20 blur-3xl [animation-delay:-5s]" />
    </div>
  );
}
