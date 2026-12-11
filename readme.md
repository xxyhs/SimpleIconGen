## About

Generate app icons for developers who aren't familiar with image editing

## Features

1. The canvas is 512 × 512 pixels, with rounded corners.
2. Choose the background and foreground colors.
3. Use a conical gradient background with selectable start, middle, and end colors.
4. Enter text or import an SVG file containing path elements as the main content. Adjust its zoom and rotation; the content stays centered.
5. Download the canvas as a PNG/ICO.

## Run

Open `index.html` in a modern browser. No build step or dependencies are required. or access https://xxyhs.github.io/SimpleIconGen/ directly

## Using the editor

- Choose a solid background or a conical gradient and set its colors.
- Switch between text and SVG path content, then adjust the foreground color, zoom, and rotation.
- SVG imports use `<path>` elements and the SVG's `viewBox` (or its width and height) for sizing. Imported paths are rendered in the selected foreground color.
- Select **Download PNG** to save the 512 × 512 icon.
