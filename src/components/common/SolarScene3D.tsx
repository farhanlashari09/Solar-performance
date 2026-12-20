import React from 'react';

interface SolarScene3DProps {
  className?: string;
}

export const SolarScene3D: React.FC<SolarScene3DProps> = ({ className = '' }) => (
  <div className={`solar-scene3d ${className}`} aria-hidden="true">
    <div className="solar-scene3d__world">
      <div className="solar-scene3d__sun" />
      <div className="solar-scene3d__orbit" />
      <div className="solar-scene3d__cloud solar-scene3d__cloud--one" />
      <div className="solar-scene3d__cloud solar-scene3d__cloud--two" />
      <div className="solar-scene3d__ground" />
      <div className="solar-scene3d__rack solar-scene3d__rack--left" />
      <div className="solar-scene3d__rack solar-scene3d__rack--right" />
      <div className="solar-scene3d__panel solar-scene3d__panel--left">
        {Array.from({ length: 12 }, (_, index) => <span key={`left-${index}`} />)}
      </div>
      <div className="solar-scene3d__panel solar-scene3d__panel--right">
        {Array.from({ length: 12 }, (_, index) => <span key={`right-${index}`} />)}
      </div>
      <div className="solar-scene3d__home">
        <div className="solar-scene3d__roof" />
        <div className="solar-scene3d__window" />
      </div>
    </div>
  </div>
);
