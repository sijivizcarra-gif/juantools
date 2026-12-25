import PdfToolkit from '@/components/PdfToolkit';
import MascotPopProvider from '@/components/mascot/MascotToast';
import '../styles/pdf.css';

export default function PdfTools() {
  return (
    <div className="wide pdf">
      <MascotPopProvider>
        <PdfToolkit />
      </MascotPopProvider>
    </div>
  );
}
