import React from 'react';
import { GameProgram } from '../components/gp/GameProgram';

export default function DraftOrderLayout({ children }: { children: React.ReactNode }) {
  return <GameProgram theme="dark">{children}</GameProgram>;
}
