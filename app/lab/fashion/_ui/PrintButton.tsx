'use client';
// Exportar a PDF con el diálogo de impresión del navegador (sin librerías ni servidor).
export default function PrintButton({ className = 'btn btn-ghost' }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      Exportar PDF
    </button>
  );
}
