import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  fontSize?: number;
  lineColor?: string;
  background?: string;
  className?: string;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  value,
  height = 42,
  width = 1.6,
  displayValue = true,
  fontSize = 12,
  lineColor = '#0f172a',
  background = 'transparent',
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: 'CODE128',
        lineColor,
        background,
        width,
        height,
        displayValue,
        fontSize,
        margin: 4,
        font: 'JetBrains Mono, monospace',
      });
    } catch {
      // Fallback if invalid chars
      try {
        JsBarcode(svgRef.current, value.replace(/[^\x20-\x7E]/g, ''), {
          format: 'CODE128',
          lineColor,
          background,
          width,
          height,
          displayValue,
          fontSize,
          margin: 4,
        });
      } catch {
        // ignore
      }
    }
  }, [value, height, width, displayValue, fontSize, lineColor, background]);

  return <svg ref={svgRef} className={className} />;
};
