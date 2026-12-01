export const boneRamps = {
  head: ['#e96662', '#fac19a'],
  spine: ['#c0a0ed', '#648ae2', '#70d4f3'],
  thorax: ['#e7a649', '#f7dda0'],
  limbs: ['#46ad94', '#a4db85'],
};

export const fittingColours = {
  rod: '#56616d',
  reinforcement: '#8b8997',
  attachment: '#7799ac',
};

export function anatomyRegion(name) {
  // The supplied assembly uses B001–B167 for anatomical parts.
  // A double-underscore suffix identifies a separate engineered component.
  if (name.startsWith('ROD_')) return 'rod';
  if (/__(?:B\d{3}|M\d{2})$/.test(name)) return 'reinforcement';
  const part = /^B\d{3}_(.+)$/.exec(name)?.[1];
  if (!part || part.includes('__')) return 'attachment';
  if (/^(?:Skull|Mandible|Hyoid_Element)$/.test(part)) return 'head';
  if (/^(?:[CTL]\d+|Ca\d+|Tail_Element)$/.test(part)) return 'spine';
  if (/^(?:Rib_\d+_[LR]|Ventral_Thorax_Element)$/.test(part)) return 'thorax';
  if (/^(?:(?:Left|Right)_(?:Scapula|Humerus|Radius|Ulna|Distal_Manus_(?:Complex|Element))|Pelvis_Hindlimb_Element)$/.test(part)) {
    return 'limbs';
  }
  return 'attachment';
}
