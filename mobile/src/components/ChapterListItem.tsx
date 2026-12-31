import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useTheme, Radii, palette } from '../theme';
import Icon from './ui/Icon';
import { ChapterWithProgress } from '../types/chapter';

interface Props {
  chapter: ChapterWithProgress;
  onToggle: (chapterId: number) => void;
  onRead: (chapter: ChapterWithProgress) => void;
  onWatch?: (chapter: ChapterWithProgress) => void;
  isUpdating?: boolean;
}

/** One row of the chapter list; the list groups the rows in a single card (see DayReadingBody). */
export default function ChapterListItem({ chapter, onToggle, onRead, onWatch, isUpdating = false }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      {/* Checkbox */}
      <TouchableOpacity
        style={styles.checkWrap}
        onPress={() => !isUpdating && onToggle(chapter.id)}
        disabled={isUpdating}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: chapter.is_read }}
        accessibilityLabel={`Marcar ${chapter.display_name} como ${chapter.is_read ? 'no leído' : 'leído'}`}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        {isUpdating ? (
          <ActivityIndicator size="small" color={colors.gold} />
        ) : chapter.is_read ? (
          <View style={[styles.checkOn, { backgroundColor: colors.gold }]}>
            <Icon name="check" size={14} color={palette.cream900} />
          </View>
        ) : (
          <View style={[styles.checkOff, { borderColor: colors.borderMed, backgroundColor: colors.background }]} />
        )}
      </TouchableOpacity>

      {/* Chapter name */}
      <TouchableOpacity
        style={styles.nameWrap}
        onPress={() => onRead(chapter)}
        activeOpacity={0.6}
      >
        <Text 
          style={[
            styles.name, 
            { color: colors.textPrimary },
            chapter.is_read && { color: colors.textMuted }
          ]} 
          numberOfLines={1}
        >
          {chapter.display_name}
        </Text>
      </TouchableOpacity>

      {/* Action buttons */}
      <View style={styles.actions}>
        {chapter.youtube_link && onWatch ? (
          <TouchableOpacity
            style={[styles.btnWatch, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => onWatch(chapter)}
            accessibilityLabel={`Escuchar ${chapter.display_name}`}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Icon name="play" size={14} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={[styles.btnRead, { backgroundColor: colors.goldFaint, borderColor: colors.goldLight }]}
          onPress={() => onRead(chapter)}
          accessibilityLabel={`Leer ${chapter.display_name}`}
          hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        >
          <Text style={[styles.btnReadText, { color: colors.primary }]}>Leer</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  checkWrap: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkOff: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  checkOn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameWrap: {
    flex: 1,
    marginHorizontal: 8,
  },
  name: {
    fontSize: 15,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnWatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnRead: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  btnReadText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
