import React, { useState } from 'react';
import { Check, Copy, FileCode2 } from 'lucide-react';
import { ANDROID_PROJECT_FILES, ProjectFile } from '../data/projectFiles';

export const CodeStudio: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>(ANDROID_PROJECT_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeFile: ProjectFile =
    ANDROID_PROJECT_FILES.find((f) => f.id === selectedId) ?? ANDROID_PROJECT_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = activeFile.content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const lines = activeFile.content.split('\n');

  return (
    <section
      id="kode-kotlin"
      className="rounded-2xl bg-[#11141B] border border-zinc-800 overflow-hidden flex flex-col"
    >
      {/* File Tabs Bar */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-zinc-800 bg-[#151922]">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Berkas Proyek Android"
        >
          {ANDROID_PROJECT_FILES.map((file) => {
            const isActive = file.id === activeFile.id;
            return (
              <button
                key={file.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedId(file.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                }`}
              >
                {file.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedId === activeFile.id ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tersalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
              <span>Salin Kode</span>
            </>
          )}
        </button>
      </div>

      {/* File Metadata Header */}
      <div className="px-5 py-3.5 border-b border-zinc-800/80 bg-[#0F1218]">
        <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
          <FileCode2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span className="truncate">{activeFile.path}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums shrink-0">{lines.length} baris</span>
        </div>
        <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{activeFile.summary}</p>
      </div>

      {/* Code Viewport */}
      <div className="relative overflow-auto max-h-[640px] bg-[#0B0D12] p-4 text-[12.5px] leading-6 font-mono">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-zinc-900/50">
                <td className="select-none pr-4 text-right text-zinc-600 w-10 align-top tabular-nums">
                  {idx + 1}
                </td>
                <td className="text-zinc-200 whitespace-pre">{line || ' '}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
