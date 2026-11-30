// Every studio page loads the same stylesheets the renderer captures with.
import '../foundation/fonts.css';
import '../foundation/tokens.css';
import '../foundation/components.css';
import '../foundation/brand.css';
import './studio.css';

import.meta.glob('../assets/*/style.css', { eager: true });
