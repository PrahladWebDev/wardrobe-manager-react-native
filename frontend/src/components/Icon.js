import React from 'react';
import { FontAwesome6 } from '@expo/vector-icons';

// The app's one icon component, drawn with Font Awesome 6.
// Screens keep passing the short names they always used ("shirt-outline",
// "chevron-forward" …); this table turns each into a Font Awesome icon and
// style. "-outline" names use the lighter Regular style where Font Awesome has
// it. Unknown names fall back to a dot instead of crashing.
//
//   <Icon name="heart-outline" size={20} color={theme.colors.text} />
//   <Icon fa="shirt" size={18} />          // any Font Awesome name directly
const MAP = {
  add: ['plus', 'solid'], 'add-circle-outline': ['circle-plus', 'solid'],
  'airplane-outline': ['plane', 'solid'],
  albums: ['layer-group', 'solid'], 'albums-outline': ['layer-group', 'solid'],
  'alert-circle': ['circle-exclamation', 'solid'], 'alert-circle-outline': ['circle-exclamation', 'solid'],
  'arrow-back': ['arrow-left', 'solid'], 'arrow-forward-outline': ['arrow-right', 'solid'],
  bag: ['bag-shopping', 'solid'], 'bag-handle-outline': ['bag-shopping', 'solid'], 'bag-outline': ['bag-shopping', 'solid'],
  'barbell-outline': ['dumbbell', 'solid'], 'barcode-outline': ['barcode', 'solid'],
  'body-outline': ['person-dress', 'solid'], 'briefcase-outline': ['suitcase-rolling', 'solid'],
  build: ['screwdriver-wrench', 'solid'], 'build-outline': ['screwdriver-wrench', 'solid'],
  'cafe-outline': ['mug-hot', 'solid'],
  calendar: ['calendar-days', 'solid'], 'calendar-outline': ['calendar-days', 'regular'],
  camera: ['camera', 'solid'], 'camera-outline': ['camera', 'solid'],
  'cash-outline': ['money-bill-wave', 'solid'],
  checkbox: ['square-check', 'solid'], checkmark: ['check', 'solid'],
  'checkmark-circle': ['circle-check', 'solid'], 'checkmark-circle-outline': ['circle-check', 'regular'],
  'checkmark-done-outline': ['check-double', 'solid'],
  'chevron-down': ['chevron-down', 'solid'], 'chevron-forward': ['chevron-right', 'solid'], 'chevron-up': ['chevron-up', 'solid'],
  'chevron-back': ['chevron-left', 'solid'],
  close: ['xmark', 'solid'], 'close-circle': ['circle-xmark', 'solid'],
  'cloud-offline-outline': ['wifi', 'solid'], 'cloud-outline': ['cloud', 'solid'], 'cloudy-outline': ['cloud', 'solid'],
  code: ['code', 'solid'], 'color-palette-outline': ['palette', 'solid'], 'create-outline': ['pen-to-square', 'regular'],
  'diamond-outline': ['gem', 'regular'], 'dice-outline': ['dice', 'solid'],
  ellipse: ['circle', 'solid'], 'ellipse-outline': ['circle', 'regular'], 'ellipsis-horizontal': ['ellipsis', 'solid'],
  'eye-off-outline': ['eye-slash', 'regular'], 'eye-outline': ['eye', 'regular'],
  'flame-outline': ['fire', 'solid'], 'footsteps-outline': ['shoe-prints', 'solid'],
  heart: ['heart', 'solid'], 'heart-dislike-outline': ['heart-crack', 'solid'], 'heart-outline': ['heart', 'regular'],
  'home-outline': ['house', 'solid'],
  image: ['image', 'solid'], 'image-outline': ['image', 'regular'], images: ['images', 'solid'], 'images-outline': ['images', 'regular'],
  'information-circle': ['circle-info', 'solid'], 'keypad-outline': ['keyboard', 'regular'],
  leaf: ['leaf', 'solid'], 'leaf-outline': ['leaf', 'solid'],
  link: ['link', 'solid'], 'link-outline': ['link', 'solid'],
  'location-outline': ['location-dot', 'solid'], 'lock-closed-outline': ['lock', 'solid'],
  'log-out-outline': ['right-from-bracket', 'solid'], 'mail-outline': ['envelope', 'regular'],
  menu: ['bars', 'solid'], 'moon-outline': ['moon', 'regular'], 'open-outline': ['arrow-up-right-from-square', 'solid'],
  'options-outline': ['sliders', 'solid'], 'partly-sunny-outline': ['cloud-sun', 'solid'],
  'people-outline': ['users', 'solid'], person: ['user', 'solid'], 'person-outline': ['user', 'regular'],
  'pricetag-outline': ['tag', 'solid'], radio: ['circle-dot', 'regular'], 'rainy-outline': ['cloud-rain', 'solid'],
  'receipt-outline': ['receipt', 'solid'], remove: ['minus', 'solid'], 'remove-circle-outline': ['circle-minus', 'solid'],
  search: ['magnifying-glass', 'solid'], 'search-outline': ['magnifying-glass', 'solid'],
  'settings-outline': ['gear', 'solid'], 'share-social-outline': ['share-nodes', 'solid'],
  shirt: ['shirt', 'solid'], 'shirt-outline': ['shirt', 'solid'], shuffle: ['shuffle', 'solid'],
  'snow-outline': ['snowflake', 'regular'], 'sparkles-outline': ['wand-magic-sparkles', 'solid'],
  'square-outline': ['square', 'regular'],
  'stats-chart': ['chart-simple', 'solid'], 'stats-chart-outline': ['chart-simple', 'solid'],
  sunny: ['sun', 'solid'], 'sunny-outline': ['sun', 'regular'], 'thunderstorm-outline': ['cloud-bolt', 'solid'],
  'trash-outline': ['trash-can', 'regular'], trophy: ['trophy', 'solid'], 'warning-outline': ['triangle-exclamation', 'solid'],
  'watch-outline': ['clock', 'regular'], water: ['soap', 'solid'], 'water-outline': ['soap', 'solid'],
  'woman-outline': ['person-dress', 'solid'],
  'download-outline': ['file-arrow-down', 'solid'], 'recycle-outline': ['recycle', 'solid'],
  'notifications-outline': ['bell', 'regular'], 'language-outline': ['language', 'solid'],
  'refresh-outline': ['rotate-right', 'solid'], 'bug-outline': ['bug', 'solid'],
};

export function faFor(name) {
  return MAP[name] || [name && FontAwesome6.glyphMap?.[name] ? name : 'circle', 'solid'];
}

export default function Icon({ name, fa, solid, size = 20, color, style, ...rest }) {
  const [glyph, variant] = fa ? [fa, solid === false ? 'regular' : 'solid'] : faFor(name);
  // Font Awesome glyphs sit a little larger than Ionicons at the same size.
  const s = Math.round(size * 0.86);
  return (
    <FontAwesome6
      name={glyph}
      size={s}
      color={color}
      solid={variant === 'solid'}
      regular={variant === 'regular'}
      style={[{ width: size, height: size, textAlign: 'center', lineHeight: size }, style]}
      {...rest}
    />
  );
}
