import WritePost from '@/features/post-create/components/WritePost';
import { useState } from 'react';

export default function WriteRoute() {
  const [draftVersion, setDraftVersion] = useState(0);

  return (
    <WritePost
      key={draftVersion}
      onDiscardDraft={() => setDraftVersion((version) => version + 1)}
    />
  );
}
