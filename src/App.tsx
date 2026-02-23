import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Key, Loader2, Play, Image as ImageIcon, Video, CheckCircle2, AlertCircle, Plus, Trash2, RefreshCw, Edit3 } from 'lucide-react';
import { generateStoryboard, generateImage, generateVideo } from './services/geminiService';
import { Scene } from './types';

// Declare aistudio on window
declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function App() {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [step, setStep] = useState<'setup' | 'editor'>('setup');
  
  const [concept, setConcept] = useState('');
  const [character, setCharacter] = useState('');
  const [numScenes, setNumScenes] = useState(3);
  
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkApiKey();
  }, []);

  const checkApiKey = async () => {
    if (window.aistudio?.hasSelectedApiKey) {
      const selected = await window.aistudio.hasSelectedApiKey();
      setHasKey(selected);
    } else {
      setHasKey(true);
    }
  };

  const handleSelectKey = async () => {
    if (window.aistudio?.openSelectKey) {
      try {
        await window.aistudio.openSelectKey();
        setHasKey(true);
      } catch (err) {
        console.error("Failed to select key", err);
      }
    }
  };

  const handleGenerateStoryboard = async () => {
    if (!concept.trim() || !character.trim()) return;
    setIsGeneratingStoryboard(true);
    setError(null);
    try {
      const storyboard = await generateStoryboard(concept, character, numScenes);
      const newScenes: Scene[] = storyboard.map((s: any, i: number) => ({
        id: `scene-${Date.now()}-${i}`,
        description: s.description,
        visualPrompt: s.visualPrompt,
        imageStatus: 'idle',
        videoStatus: 'idle'
      }));
      setScenes(newScenes);
      setStep('editor');
    } catch (err: any) {
      setError(err.message || "Failed to generate storyboard");
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const updateScene = (id: string, updates: Partial<Scene>) => {
    setScenes(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const handleAddScene = () => {
    const newScene: Scene = {
      id: `scene-${Date.now()}`,
      description: "New scene description...",
      visualPrompt: `Cinematic shot, ${character}, highly detailed...`,
      imageStatus: 'idle',
      videoStatus: 'idle'
    };
    setScenes([...scenes, newScene]);
  };

  const handleDeleteScene = (id: string) => {
    setScenes(scenes.filter(s => s.id !== id));
  };

  const handleGenerateImage = async (sceneId: string, prompt: string) => {
    updateScene(sceneId, { imageStatus: 'generating', error: undefined });
    try {
      const imageBase64 = await generateImage(prompt);
      updateScene(sceneId, { 
        imageStatus: 'done', 
        imageBase64,
        imageUrl: `data:image/jpeg;base64,${imageBase64}`
      });
    } catch (err: any) {
      updateScene(sceneId, { imageStatus: 'error', error: err.message || "Image generation failed" });
    }
  };

  const handleGenerateVideo = async (sceneId: string, prompt: string, imageBase64: string) => {
    updateScene(sceneId, { videoStatus: 'generating', error: undefined });
    try {
      const videoUrl = await generateVideo(prompt, imageBase64);
      updateScene(sceneId, { videoStatus: 'done', videoUrl });
    } catch (err: any) {
      updateScene(sceneId, { videoStatus: 'error', error: err.message || "Video generation failed" });
    }
  };

  if (hasKey === null) {
    return <div className="min-h-screen flex items-center justify-center bg-[#050505]"><Loader2 className="w-8 h-8 animate-spin text-white/50" /></div>;
  }

  if (!hasKey) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505] p-6">
        <div className="max-w-md w-full glass-panel p-8 rounded-3xl text-center">
          <Key className="w-12 h-12 mx-auto mb-6 text-white/80" />
          <h1 className="text-2xl font-serif mb-4">Director's Access Required</h1>
          <p className="text-white/60 mb-8 text-sm leading-relaxed">
            To generate high-quality music videos using Veo and Nano Banana Pro, you need to provide your Gemini API key.
          </p>
          <button 
            onClick={handleSelectKey}
            className="w-full bg-white text-black py-3 rounded-full font-medium hover:bg-white/90 transition-colors"
          >
            Connect API Key
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white p-6 md:p-12">
      <div className="max-w-7xl mx-auto">
        <header className="mb-12 text-center">
          <h1 className="text-5xl md:text-6xl font-serif font-light tracking-tight mb-4">
            AI Music Video <span className="italic text-white/50">Director</span>
          </h1>
          <p className="text-white/50 uppercase tracking-[0.2em] text-sm">Powered by Gemini Pro & Veo</p>
        </header>

        {step === 'setup' ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto glass-panel p-8 rounded-3xl space-y-8"
          >
            <div>
              <label className="block text-sm uppercase tracking-widest text-white/50 mb-4">1. The Concept / Lyrics</label>
              <textarea
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                placeholder="Describe the vibe, story, or paste the lyrics..."
                className="w-full bg-transparent border-b border-white/10 focus:border-white/50 outline-none resize-none text-xl font-serif leading-relaxed placeholder:text-white/20 pb-4 min-h-[100px]"
              />
            </div>

            <div>
              <label className="block text-sm uppercase tracking-widest text-white/50 mb-4">2. Main Character / Subject</label>
              <textarea
                value={character}
                onChange={(e) => setCharacter(e.target.value)}
                placeholder="Describe the main character in detail to maintain consistency across scenes (e.g., 'A young woman with neon pink hair, wearing a silver jacket...')"
                className="w-full bg-transparent border-b border-white/10 focus:border-white/50 outline-none resize-none text-lg font-serif leading-relaxed placeholder:text-white/20 pb-4 min-h-[80px]"
              />
            </div>

            <div>
              <label className="block text-sm uppercase tracking-widest text-white/50 mb-4">3. Number of Scenes</label>
              <div className="flex items-center gap-4">
                {[3, 5, 7, 10].map(num => (
                  <button
                    key={num}
                    onClick={() => setNumScenes(num)}
                    className={`w-12 h-12 rounded-full border flex items-center justify-center transition-colors ${
                      numScenes === num 
                        ? 'bg-white text-black border-white' 
                        : 'border-white/20 text-white/50 hover:border-white/50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {error && <div className="text-red-400 text-sm">{error}</div>}
            
            <button
              onClick={handleGenerateStoryboard}
              disabled={isGeneratingStoryboard || !concept.trim() || !character.trim()}
              className="w-full bg-white text-black py-4 rounded-full font-medium flex items-center justify-center gap-2 hover:bg-white/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-8"
            >
              {isGeneratingStoryboard ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Writing Storyboard...</>
              ) : (
                <><Sparkles className="w-5 h-5" /> Generate Storyboard</>
              )}
            </button>
          </motion.div>
        ) : (
          <div className="space-y-8">
            <div className="flex items-center justify-between bg-white/5 p-4 rounded-2xl border border-white/10">
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setStep('setup')}
                  className="text-sm text-white/50 hover:text-white uppercase tracking-wider px-4 py-2 rounded-full hover:bg-white/10 transition-colors"
                >
                  ← Back to Setup
                </button>
                <div className="h-4 w-px bg-white/20"></div>
                <span className="text-sm text-white/70">{scenes.length} Scenes</span>
              </div>
              <button 
                onClick={handleAddScene}
                className="flex items-center gap-2 text-sm bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-full transition-colors"
              >
                <Plus className="w-4 h-4" /> Add Scene
              </button>
            </div>
            
            <div className="grid gap-8">
              {scenes.map((scene, index) => (
                <SceneEditor 
                  key={scene.id} 
                  scene={scene} 
                  index={index} 
                  onUpdate={(updates) => updateScene(scene.id, updates)}
                  onDelete={() => handleDeleteScene(scene.id)}
                  onGenerateImage={() => handleGenerateImage(scene.id, scene.visualPrompt)}
                  onGenerateVideo={() => handleGenerateVideo(scene.id, scene.visualPrompt, scene.imageBase64!)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SceneEditor({ 
  scene, 
  index, 
  onUpdate, 
  onDelete,
  onGenerateImage,
  onGenerateVideo
}: { 
  scene: Scene; 
  index: number; 
  onUpdate: (updates: Partial<Scene>) => void;
  onDelete: () => void;
  onGenerateImage: () => void;
  onGenerateVideo: () => void;
}) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel rounded-3xl overflow-hidden flex flex-col lg:flex-row border border-white/10"
    >
      {/* Editor Panel */}
      <div className="p-6 lg:w-1/2 flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 bg-black/20">
        <div className="flex items-center justify-between mb-6">
          <div className="text-white/50 font-mono text-sm tracking-widest">SCENE {String(index + 1).padStart(2, '0')}</div>
          <button onClick={onDelete} className="text-white/30 hover:text-red-400 transition-colors p-2">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
        
        <div className="space-y-6 flex-grow">
          <div>
            <label className="flex items-center gap-2 text-xs uppercase tracking-widest text-white/40 mb-2">
              <Edit3 className="w-3 h-3" /> Action / Description
            </label>
            <textarea
              value={scene.description}
              onChange={(e) => onUpdate({ description: e.target.value })}
              className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm focus:border-white/30 outline-none resize-none min-h-[80px]"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs uppercase tracking-widest text-white/40 mb-2">
              <ImageIcon className="w-3 h-3" /> Visual Prompt (For AI)
            </label>
            <textarea
              value={scene.visualPrompt}
              onChange={(e) => onUpdate({ visualPrompt: e.target.value })}
              className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm font-serif italic text-white/80 focus:border-white/30 outline-none resize-none min-h-[120px]"
            />
          </div>
        </div>
        
        {scene.error && (
          <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2 text-red-400 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <p>{scene.error}</p>
          </div>
        )}
      </div>
      
      {/* Preview Panel */}
      <div className="lg:w-1/2 flex flex-col bg-[#0a0a0a]">
        {/* Image Section */}
        <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-2 h-2 rounded-full ${scene.imageStatus === 'done' ? 'bg-emerald-400' : scene.imageStatus === 'generating' ? 'bg-blue-400 animate-pulse' : 'bg-white/20'}`} />
            <span className="text-xs uppercase tracking-widest text-white/60">1. Keyframe</span>
          </div>
          <button
            onClick={onGenerateImage}
            disabled={scene.imageStatus === 'generating'}
            className="w-full sm:w-auto px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {scene.imageStatus === 'generating' ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</>
            ) : scene.imageUrl ? (
              <><RefreshCw className="w-4 h-4" /> Regenerate Image</>
            ) : (
              <><ImageIcon className="w-4 h-4" /> Generate Image</>
            )}
          </button>
        </div>

        {/* Video Section */}
        <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row gap-4 items-center justify-between bg-black/20">
          <div className="flex items-center gap-3">
            <div className={`w-2 h-2 rounded-full ${scene.videoStatus === 'done' ? 'bg-emerald-400' : scene.videoStatus === 'generating' ? 'bg-purple-400 animate-pulse' : 'bg-white/20'}`} />
            <span className="text-xs uppercase tracking-widest text-white/60">2. Motion (Veo)</span>
          </div>
          <button
            onClick={onGenerateVideo}
            disabled={scene.videoStatus === 'generating' || !scene.imageBase64}
            className={`w-full sm:w-auto px-4 py-2 rounded-full text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
              !scene.imageBase64 ? 'bg-white/5 text-white/30 cursor-not-allowed' : 'bg-white text-black hover:bg-white/90'
            }`}
          >
            {scene.videoStatus === 'generating' ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Animating...</>
            ) : scene.videoUrl ? (
              <><RefreshCw className="w-4 h-4" /> Regenerate Video</>
            ) : (
              <><Video className="w-4 h-4" /> Generate Video</>
            )}
          </button>
        </div>

        {/* Media Display */}
        <div className="flex-grow relative aspect-video bg-black flex items-center justify-center overflow-hidden">
          {scene.videoUrl ? (
            <video 
              src={scene.videoUrl} 
              controls 
              autoPlay 
              loop 
              className="w-full h-full object-contain"
            />
          ) : scene.imageUrl ? (
            <div className="w-full h-full relative">
              <img src={scene.imageUrl} alt="Scene keyframe" className="w-full h-full object-contain" />
              {scene.videoStatus === 'generating' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                    <span className="text-xs font-medium tracking-widest uppercase text-white">Veo is animating...</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-white/20 flex flex-col items-center gap-2">
              <ImageIcon className="w-8 h-8 opacity-50" />
              <span className="text-xs uppercase tracking-widest">No Media Yet</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
