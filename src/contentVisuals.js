function deriveFallbackMonogram(labelSource, fallback = "SK") {
  if (typeof labelSource === "string" && labelSource.trim()) {
    return labelSource.trim().slice(0, 2).toUpperCase();
  }

  return fallback;
}

export function getSkillIconLabel(skillDefinition) {
  return deriveFallbackMonogram(
    skillDefinition?.iconLabel ||
      skillDefinition?.name
        ?.split(/\s+/)
        .map((part) => part[0] ?? "")
        .join(""),
    "SK"
  );
}

export function createSkillVisualMarkup(skillDefinition) {
  if (!skillDefinition) {
    return `<span class="skill-monogram">SK</span>`;
  }

  if (skillDefinition.iconUrl) {
    return `<img src="${skillDefinition.iconUrl}" alt="" />`;
  }

  return `<span class="skill-monogram">${getSkillIconLabel(skillDefinition)}</span>`;
}

export function getItemIconLabel(itemDefinition) {
  return deriveFallbackMonogram(
    itemDefinition?.iconLabel ||
      itemDefinition?.name
        ?.split(/\s+/)
        .map((part) => part[0] ?? "")
        .join(""),
    "IT"
  );
}

export function createItemVisualMarkup(itemDefinition) {
  if (!itemDefinition) {
    return `<span class="item-icon-glyph">IT</span>`;
  }

  if (itemDefinition.iconUrl) {
    return `<img src="${itemDefinition.iconUrl}" alt="" />`;
  }

  return `<span class="item-icon-glyph">${getItemIconLabel(itemDefinition)}</span>`;
}

