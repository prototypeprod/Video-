export interface Scene {
  id: string;
  description: string;
  visualPrompt: string;
  imageStatus: 'idle' | 'generating' | 'done' | 'error';
  videoStatus: 'idle' | 'generating' | 'done' | 'error';
  imageUrl?: string;
  imageBase64?: string;
  videoUrl?: string;
  error?: string;
}

export interface Project {
  title: string;
  concept: string;
  character: string;
  scenes: Scene[];
}
