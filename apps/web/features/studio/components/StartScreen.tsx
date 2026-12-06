'use client';
import {useStudio} from '../context';
import styles from '../studio.module.css';
import {Button} from '@/ui';
import {Select} from '@/ui';
import Link from 'next/link';
import {useState} from 'react';
import {PURPOSES} from '@/features/platform/labels';

export function StartScreen({assembleEnabled = false}: {assembleEnabled?: boolean}) {
  const api = useStudio();
  const [profile, setProfile] = useState('');
  const [choosingProfile, setChoosingProfile] = useState(false);
  const profileSchema = api.core?.service.getSchema({target: 'blueprint', fields: ['profile']});
  const profiles = profileSchema?.ok ? profileSchema.value.properties.profile?.enum ?? [] : [];
  return (
    <section className={styles.start} aria-labelledby="start-title">
      <h2 id="start-title" className={styles.startTitle}>무엇을 만들까요?</h2>
      {assembleEnabled ? <section className={styles.startSection} aria-labelledby="assembly-start-title">
      <h3 id="assembly-start-title" className={styles.startSub}>새 디자인 조립</h3>
      <p className={styles.startLead}>만들 페이지 유형을 고른 뒤 디자인 후보를 비교하거나 재료부터 직접 선택합니다. 완성한 결과를 HTML·CSS·Blueprint로 내보낼 수 있습니다.</p>
      <ul className={styles.startPurposes} aria-label="페이지 유형으로 조립 시작" data-testid="start-purposes">
        {PURPOSES.map(p => <li key={p.id}><Link href={`/studio/assemble?purpose=${p.id}&step=direction`} prefetch={false} className={styles.startPurpose}><strong>{p.label}</strong><span>{p.blurb}</span></Link></li>)}
      </ul>
      </section> : null}
      <section className={styles.startSection} aria-labelledby="document-start-title">
      <h3 id="document-start-title" className={styles.startSub}>문서와 템플릿 편집</h3>
      <p className={styles.startLead}>기존 템플릿의 구조와 내용을 직접 수정하거나 Blueprint JSON을 가져옵니다. 편집 내용은 이 브라우저에 자동 저장됩니다.</p>
      <div className="btn-row">
        <Button variant="primary" onClick={() => api.withCore(() => api.edit({kind: 'start', request: {}}))}>기본 템플릿으로 시작</Button>
        <Button variant="secondary" onClick={() => api.withCore(() => api.openDialog({kind: 'template'}))}>템플릿 고르기</Button>
        <Button variant="secondary" onClick={() => api.withCore(() => api.openDialog({kind: 'import'}))}>JSON 가져오기</Button>
      </div>
      <div className={styles.startAdvanced} aria-label="고급 문서 시작 옵션"><h4>고급 시작 옵션</h4><p className={styles.startLead}>특정 문서 계약 또는 등록된 Design Profile이 필요한 경우 사용합니다.</p>
      <div className="btn-row"><Button variant="secondary" onClick={() => api.withCore(() => api.edit({kind: 'start', request: {catalogVersion: '2.6.0'}}))}>2.6.0 템플릿으로 시작</Button></div>
      {!choosingProfile ? <Button onClick={() => api.withCore(() => setChoosingProfile(true))}>Design Profile로 시작</Button> : profiles.length ? <div className="btn-row">
        <Select id="start-profile" label="Design Profile" value={profile} placeholder="프로파일 고르기"
          options={profiles.map(id => ({value: id, label: id}))} onChange={setProfile} />
        <Button disabled={!profile} onClick={() => api.withCore(() => api.edit({kind: 'start', request: {profile}}))}>프로파일 적용</Button>
      </div> : <p role="status">Design Profile 목록을 불러오는 중입니다…</p>}
      </div>
      </section>
    </section>
  );
}
