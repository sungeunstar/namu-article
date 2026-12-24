import "pretendard/dist/web/variable/pretendardvariable.css";
import "@fontsource/great-vibes/latin-400.css";
import "./style.css";
export const metadata = {
  title: "NAMU CROSSMAS | 2026 나무십자가교회 성탄축제",
  description: "오늘의 무대에 따뜻한 마음을 보내 주세요.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
