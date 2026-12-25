// Ang carabao ng JuanTools ang kapalit ng mascot ng DocuNest
import Juan from '../../../components/Mascot';
export default function Dockie({ size = 96 }: { size?: number; [key: string]: unknown }) {
  return <Juan size={size} />;
}
