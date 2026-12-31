import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '../../lib/utils';

/** Foto da loja; sem imagem (ou se ela não carregar) mostra um espaço neutro. */
const LojaImagem: React.FC<{ src?: string; alt: string; className?: string }> = ({ src, alt, className }) => {
  const [falhou, setFalhou] = useState(false);
  useEffect(() => setFalhou(false), [src]);
  if (!src || falhou) {
    return (
      <span className={cn('flex items-center justify-center bg-muted text-muted-foreground', className)}>
        <ImageOff className="w-5 h-5" aria-hidden />
      </span>
    );
  }
  return (
    <img src={src} alt={alt} loading="lazy" onError={() => setFalhou(true)} className={cn('block object-contain bg-white', className)} />
  );
};

export default LojaImagem;
