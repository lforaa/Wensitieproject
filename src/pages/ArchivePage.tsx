import { ArchiveSection, Footer } from '@/components/sections';

export default function ArchivePage() {
  return (
    <>
      <ArchiveSection limit={100} />
      <Footer />
    </>
  );
}