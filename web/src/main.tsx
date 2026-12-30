/**
 * 화면 시작점. index.html의 <div id="root"> 안에 App을 그린다.
 * - StrictMode: 개발 모드에서만 컴포넌트를 두 번 그려서 실수(정리 안 된 effect 등)를 일찍 찾게 해 준다.
 *   배포 빌드에는 영향이 없다.
 * - app.css: Tailwind와 앱 전체 색·글꼴(Pretendard) 설정
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
