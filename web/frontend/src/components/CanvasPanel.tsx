import React, { useState } from 'react';

export interface DiagramItem {
  id: string;
  prompt: string;
  audience?: string;
  aspect_ratio: string;
  resolution: string;
  model?: string;
  imageUrl: string;
  created_at: string;
}

// Supported model identifiers. Keep in lockstep with the backend (etch.PROVIDERS).
export type ModelId =
  | 'gemini-nano-banana-2.1'
  | 'gemini-3.1-flash-lite-image'
  | 'gemini-3-pro-image'
  | 'mai-image-2.7';

interface ModelCapability {
  label: string;
  aspect_ratios: string[];
  resolutions: string[];
}

const STANDARD_RATIOS = ['16:9', '1:1', '9:16', '4:3', '3:4', '3:2', '2:3', '4:5', '5:4', '21:9'];
const NB2_RATIOS = [...STANDARD_RATIOS, '4:1', '1:4', '8:1', '1:8'];
const PRO_RESOLUTIONS = ['1K', '2K', '4K'];
const NB2_1_RESOLUTIONS = ['512px', '1K', '2K', '4K'];

// Client-side single source of truth for per-model capabilities. Mirrors the backend
// validation exactly so the UI prevents unsupported combos rather than relying on a
// FAILED job response.
export const CAPABILITIES: Record<ModelId, ModelCapability> = {
  'gemini-nano-banana-2.1': {
    label: 'Nano Banana 2.1 (Default)',
    aspect_ratios: NB2_RATIOS,
    resolutions: NB2_1_RESOLUTIONS,
  },
  'gemini-3.1-flash-lite-image': {
    label: 'Nano Banana 2 Lite (Fast)',
    aspect_ratios: NB2_RATIOS,
    resolutions: ['1K'],
  },
  'gemini-3-pro-image': {
    label: 'Gemini 3 Pro (Nano Banana Pro)',
    aspect_ratios: STANDARD_RATIOS,
    resolutions: PRO_RESOLUTIONS,
  },
  'mai-image-2.7': {
    label: 'MAI-Image-2.7',
    aspect_ratios: ['16:9', '1:1', '9:16', '4:3', '3:4', '3:2', '2:3'],
    resolutions: ['1K', '2K'],
  },
};

const RATIO_LABELS: Record<string, string> = {
  '16:9': '16:9 (Widescreen)',
  '1:1': '1:1 (Square)',
  '9:16': '9:16 (Vertical)',
  '4:3': '4:3 (Classic)',
  '3:4': '3:4 (Portrait)',
  '3:2': '3:2 (Editorial Landscape)',
  '2:3': '2:3 (Editorial Portrait)',
  '4:5': '4:5 (Social Card)',
  '5:4': '5:4 (Print Card)',
  '21:9': '21:9 (Ultrawide)',
  '4:1': '4:1 (Wide Banner)',
  '1:4': '1:4 (Tall Scroll)',
  '8:1': '8:1 (Panoramic Strip)',
  '1:8': '1:8 (Vertical Strip)',
};

const RESOLUTION_LABELS: Record<string, string> = {
  '512px': '512px Fast Draft',
  '1K': '1K Standard',
  '2K': '2K High-Definition',
  '4K': '4K Ultra-Crisp',
};

interface CanvasPanelProps {
  activeDiagram: DiagramItem | null;
  history: DiagramItem[];
  config: {
    aspect_ratio: string;
    resolution: string;
    audience: string;
    codebase_path: string;
    use_codebase: boolean;
    model: string;
  };
  onChangeConfig: (key: string, value: string | boolean) => void;
  onSelectDiagram: (item: DiagramItem) => void;
}

export const CanvasPanel: React.FC<CanvasPanelProps> = ({
  activeDiagram,
  history,
  config,
  onChangeConfig,
  onSelectDiagram,
}) => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Resolve the active model's capabilities (fall back to Nano Banana 2.1 for any unknown id).
  const activeModel: ModelId =
    (config.model as ModelId) in CAPABILITIES
      ? (config.model as ModelId)
      : 'gemini-nano-banana-2.1';
  const caps = CAPABILITIES[activeModel];

  const handleDownload = () => {
    if (!activeDiagram) return;
    const link = document.createElement('a');
    link.href = activeDiagram.imageUrl;
    link.download = `etch_diagram_${activeDiagram.id.slice(0, 8)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopy = async () => {
    if (!activeDiagram) return;
    try {
      const response = await fetch(activeDiagram.imageUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob })
      ]);
      alert("Image copied to clipboard successfully!");
    } catch (err) {
      alert("Failed to copy image: " + err);
    }
  };

  return (
    <div className="panel" style={{ borderRight: 'none' }}>
      <div className="panel-header">
        <h2>🎨 Canvas & History</h2>
        <button className="settings-btn" onClick={() => setIsDrawerOpen(true)}>
          ⚙️ Configurations
        </button>
      </div>

      {/* Dynamic Slide-out Drawer */}
      <div className={`drawer-overlay ${isDrawerOpen ? 'open' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-outfit)', color: 'var(--accent-teal)' }}>⚙️ Drawing Settings</h3>
          <button className="settings-btn" onClick={() => setIsDrawerOpen(false)}>Close</button>
        </div>

        <div className="settings-group">
          <label>Model</label>
          <select
            className="settings-select"
            value={config.model}
            onChange={(e) => onChangeConfig('model', e.target.value)}
          >
            {(Object.keys(CAPABILITIES) as ModelId[]).map((id) => (
              <option key={id} value={id}>
                {CAPABILITIES[id].label}
              </option>
            ))}
          </select>
        </div>

        <div className="settings-group">
          <label>Aspect Ratio</label>
          <select
            className="settings-select"
            value={config.aspect_ratio}
            onChange={(e) => onChangeConfig('aspect_ratio', e.target.value)}
          >
            {NB2_RATIOS.map((ratio) => {
              const supported = caps.aspect_ratios.includes(ratio);
              return (
                <option key={ratio} value={ratio} disabled={!supported}>
                  {RATIO_LABELS[ratio] ?? ratio}
                  {supported ? '' : ` — unsupported on ${caps.label}`}
                </option>
              );
            })}
          </select>
        </div>

        <div className="settings-group">
          <label>Resolution</label>
          <select
            className="settings-select"
            value={config.resolution}
            onChange={(e) => onChangeConfig('resolution', e.target.value)}
          >
            {NB2_1_RESOLUTIONS.map((res) => {
              const supported = caps.resolutions.includes(res);
              return (
                <option key={res} value={res} disabled={!supported}>
                  {RESOLUTION_LABELS[res] ?? res}
                  {supported ? '' : ` — unsupported on ${caps.label}`}
                </option>
              );
            })}
          </select>
        </div>

        <div className="settings-group">
          <label>Target Audience (Prose)</label>
          <input
            type="text"
            className="settings-input"
            value={config.audience}
            onChange={(e) => onChangeConfig('audience', e.target.value)}
            placeholder="e.g., onboarding engineer"
          />
        </div>

        <div className="settings-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <input
            type="checkbox"
            id="use-codebase-chk"
            checked={config.use_codebase}
            onChange={(e) => onChangeConfig('use_codebase', e.target.checked)}
            style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--accent-teal)' }}
          />
          <label htmlFor="use-codebase-chk" style={{ cursor: 'pointer', margin: 0, userSelect: 'none', color: 'var(--text-primary)' }}>
            Include local codebase context (file tree)
          </label>
        </div>

        <div className="settings-group" style={{ opacity: config.use_codebase ? 1 : 0.4, transition: 'opacity 0.2s' }}>
          <label>Active Codebase Absolute Path</label>
          <input
            type="text"
            className="settings-input"
            value={config.codebase_path}
            onChange={(e) => onChangeConfig('codebase_path', e.target.value)}
            placeholder="/Users/username/project"
            disabled={!config.use_codebase}
          />
        </div>
      </div>

      {/* Main interactive canvas viewer */}
      <div className="canvas-view">
        {activeDiagram ? (
          <div className="canvas-inner">
            <img src={activeDiagram.imageUrl} alt={activeDiagram.prompt} />
            <div className="canvas-overlay-btn">
              <button className="action-btn" title="Download Image" onClick={handleDownload}>📥</button>
              <button className="action-btn" title="Copy Clipboard" onClick={handleCopy}>📋</button>
            </div>
            <div style={{ position: 'absolute', bottom: '12px', left: '12px', background: 'rgba(0,0,0,0.7)', padding: '6px 12px', borderRadius: '4px', fontSize: '0.75rem', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              <strong>Prompt:</strong> {activeDiagram.prompt.slice(0, 50)}... | <strong>Ratio:</strong> {activeDiagram.aspect_ratio} | <strong>Res:</strong> {activeDiagram.resolution}
              {activeDiagram.model ? <> | <strong>Model:</strong> {CAPABILITIES[activeDiagram.model as ModelId]?.label ?? activeDiagram.model}</> : null}
            </div>
          </div>
        ) : (
          <div style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.9rem' }}>
            No active diagram loaded. Sketch one in the chat.
          </div>
        )}
      </div>

      {/* Gallery bottom sliding tray */}
      <div className="gallery-pane">
        <div className="gallery-title">📁 Recent Sketches ({history.length})</div>
        <div className="gallery-items">
          {history.map((item) => (
            <div
              key={item.id}
              className={`gallery-item ${activeDiagram?.id === item.id ? 'active' : ''}`}
              onClick={() => onSelectDiagram(item)}
            >
              <img src={item.imageUrl} alt={item.prompt} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
