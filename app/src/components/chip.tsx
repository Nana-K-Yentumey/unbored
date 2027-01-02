import { StyleSheet, Text } from "react-native";

import { Icon } from "@/components/icon";
import { Tappable } from "@/components/tappable";
import { colors, MAX_FONT_SCALE, radius, size, space, type } from "@/lib/theme";

/** A choice that can be switched on or off, on its own or in a group. */
export function Chip({
  label,
  selected,
  onPress,
  role = "checkbox",
  menu,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** "checkbox" when several can be on, "tab" when exactly one is. */
  role?: "checkbox" | "tab";
  /** For a chip that opens choices: what they are for, since its label may be the choice made. */
  menu?: { name: string; isOpen: boolean };
}) {
  const textColor = selected ? colors.actionText : colors.textSecondary;
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole={menu ? "button" : role}
      // Not accessibilityState, which doesn't reach the web build.
      aria-expanded={menu?.isOpen}
      aria-selected={!menu && role === "tab" ? selected : undefined}
      aria-checked={!menu && role === "checkbox" ? selected : undefined}
      accessibilityLabel={menu && selected ? `${menu.name}, ${label}` : label}
      style={[styles.chip, selected && styles.selected]}
      pressedStyle={!selected && styles.pressed}
    >
      <Text
        style={[styles.label, { color: textColor }]}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {label}
      </Text>
      {menu && (
        <Icon name={menu.isOpen ? "collapse" : "expand"} size={size.iconSmall} color={textColor} />
      )}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: size.touch,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.glassPressed },
  selected: { backgroundColor: colors.action },
  label: type.label,
});
