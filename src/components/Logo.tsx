import Link from 'next/link';

export function Logo() {
  return (
    <Link className="logo" href="/" aria-label="NacroStudios home">
      <svg viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
        <path className="post" d="M0 0h1v5H0zM4 0h1v5H4z" />
        <path className="bar" d="M1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3z" />
      </svg>
      NacroStudios
    </Link>
  );
}
