'use client';
import {useRouter} from 'next/navigation';
import {Button} from '@/ui/Button';

export function BackButton() {
  const router = useRouter();
  return <Button size="sm" onClick={() => router.back()} data-testid="undo-step">이전 선택으로</Button>;
}

