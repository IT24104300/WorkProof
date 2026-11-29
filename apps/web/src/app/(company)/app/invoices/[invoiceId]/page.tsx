import { PagePlaceholder } from '@/components/shared/PagePlaceholder';
import { RecordDetail } from '@/components/shared/RecordDetail';

export default async function Page({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params;
  return (
    <RecordDetail kind="invoice" id={invoiceId}>
      <PagePlaceholder nested />
    </RecordDetail>
  );
}
