import { useEffect, useRef, useState } from 'react';

type HeroLayer = {
  url: string;
  heroClass: string;
};

type CompanyHeroProps = {
  variant: 'desktop' | 'mobile';
  heroClass: string;
  imageUrl: string;
};

const SLICE_MS = 650;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function CompanyHero({ variant, heroClass, imageUrl }: CompanyHeroProps) {
  const [outgoing, setOutgoing] = useState<HeroLayer>({ url: imageUrl, heroClass });
  const [incoming, setIncoming] = useState<HeroLayer | null>(null);
  const [animKey, setAnimKey] = useState(0);
  const targetUrl = useRef(imageUrl);
  const incomingRef = useRef<HeroLayer | null>(null);

  incomingRef.current = incoming;

  useEffect(() => {
    if (imageUrl === '' || imageUrl === targetUrl.current) {
      return;
    }

    targetUrl.current = imageUrl;
    const next: HeroLayer = { url: imageUrl, heroClass };

    if (prefersReducedMotion() || outgoing.url === '') {
      setOutgoing(next);
      setIncoming(null);
      return;
    }

    setIncoming(next);
    setAnimKey((key) => key + 1);
  }, [imageUrl, heroClass, outgoing.url]);

  useEffect(() => {
    if (incoming === null) {
      return;
    }

    const timer = window.setTimeout(() => {
      const layer = incomingRef.current;
      if (layer === null) {
        return;
      }
      setOutgoing(layer);
      setIncoming(null);
    }, SLICE_MS);

    return () => window.clearTimeout(timer);
  }, [incoming, animKey]);

  return (
    <div className={`company-hero company-hero--${variant}`} aria-hidden="true">
      <div
        className={`company-hero__layer ${outgoing.heroClass}${incoming !== null ? ' is-outgoing' : ''}`}
        style={outgoing.url === '' ? undefined : { backgroundImage: `url(${outgoing.url})` }}
      />
      {incoming !== null ? (
        <div
          key={animKey}
          className={`company-hero__layer ${incoming.heroClass} is-incoming`}
          style={{ backgroundImage: `url(${incoming.url})` }}
        />
      ) : null}
    </div>
  );
}
