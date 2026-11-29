import { PagePlaceholder } from '@/components/shared/PagePlaceholder';
import { RecordDetail } from '@/components/shared/RecordDetail';

export default async function Page({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  return (
    <RecordDetail kind="job" id={jobId}>
      <PagePlaceholder nested />
    </RecordDetail>
  );
}
