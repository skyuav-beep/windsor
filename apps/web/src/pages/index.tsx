import Head from 'next/head';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { ThemeToggle, ThemeMode } from '@windsor/ui';

export default function Home() {
  const { theme, setTheme, systemTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const currentTheme = theme === 'system' ? systemTheme : theme;
  const handleThemeChange = (value: ThemeMode) => {
    setTheme(value);
  };

  return (
    <>
      <Head>
        <title>Windsor Broker Console</title>
      </Head>
      <main className="container">
        <header className="hero">
          <h1>Windsor Broker Admin Console</h1>
          <p>
            시스템 기본 테마와 추천 보너스/출금 관리를 위한 Next.js 기반 어드민
            프론트엔드 골격입니다.
          </p>
          <ThemeToggle fallback="system" onThemeChange={handleThemeChange} />
        </header>
        <section className="grid">
          <article>
            <h2>핵심 기능 영역</h2>
            <ul>
              <li>회원/추천 트리 관리</li>
              <li>수익 입력 및 보너스 분배 현황</li>
              <li>출금 요청 승인 및 mblock API 송금</li>
            </ul>
          </article>
          <article>
            <h2>현재 테마</h2>
            <p>{mounted ? currentTheme : '로딩 중...'}</p>
          </article>
        </section>
      </main>
    </>
  );
}
