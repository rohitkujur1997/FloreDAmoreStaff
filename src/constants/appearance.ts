import { Platform } from 'react-native';

// Original café palette: deep green, cream and gold.
// Semantic status colors stay distinct from the decorative brand palette.
export const appearance = {
  background: '#071C12',
  surface: '#102B1E',
  surfaceRaised: '#234332',
  border: '#294D38',
  cream: '#F5E9D4',
  gold: '#E8C979',
  muted: '#A4B6AA',
  olive: '#43502C',
  displayFont: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
};
