import { studyFontVars } from "../study-fonts";

export default function R3Layout({ children }: { children: React.ReactNode }) {
  return <div className={studyFontVars}>{children}</div>;
}
