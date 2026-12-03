import { useEffect } from 'react';
import gallery from './gallery.json';
import { Link } from './router';

/**
 * Curated looks, each a pre-rendered animated SVG (built by
 * scripts/build-gallery.mjs) that opens in the studio with its settings.
 */
export function Gallery() {
  useEffect(() => {
    document.title = 'Gallery · emoji-ascii';
  }, []);

  return (
    <div className="gallery">
      <header className="gallery-head">
        <h1>Gallery</h1>
        <p>Every one of these is a single emoji and a few options. Open one in the studio to tune it and copy the code.</p>
      </header>
      <ul className="gallery-grid">
        {gallery.map((item) => (
          <li key={item.id}>
            <Link to={`/?${item.query}`} className="gallery-card">
              <img src={`/gallery/${item.id}.svg`} alt={`${item.emoji} ${item.title}, as animated ASCII art`} loading="lazy" decoding="async" />
              <span className="gallery-meta">
                <span>
                  {item.emoji} {item.title}
                </span>
                <span className="gallery-open">Open in studio →</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="gallery-credit">
        Made by <a href="https://choubari.com">Kawtar Choubari</a> · <a href="https://github.com/choubari/emoji-ascii">Open source on GitHub</a>
      </p>
    </div>
  );
}
