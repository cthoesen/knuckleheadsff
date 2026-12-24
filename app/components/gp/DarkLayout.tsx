import React from 'react';
import { GameProgram } from './GameProgram';

/** Layout for tool routes: the dark theme and its fonts. */
export default function DarkLayout({ children }: { children: React.ReactNode }) {
  return <GameProgram theme="dark">{children}</GameProgram>;
}
