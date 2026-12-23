/** Левая тёмная половина страниц входа и регистрации. */
export default function AuthHero({ text, children }) {
  return (
    <section className="auth-hero">
      <div className="hazard" />
      <h1>Склад<b>ДСМ</b></h1>
      <p>{text}</p>
      {children}
    </section>
  )
}
