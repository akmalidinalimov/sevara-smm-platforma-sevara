/** Studiya sahifalari "Eski ko'rinish"da ham buzilmasin: uslublar shu o'ram ichida ham ishlaydi */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <div data-ui="studio" style={{ display: "contents" }}>{children}</div>;
}
