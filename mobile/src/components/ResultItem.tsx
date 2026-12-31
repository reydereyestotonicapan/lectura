import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme, Radii, createShadows } from '../theme';
import { Question, SubmitResult } from '../types/api';
import Icon from './ui/Icon';

interface Props {
  question: Question;
  result: SubmitResult;
}

export default function ResultItem({ question, result }: Props) {
  const { colors, isDark } = useTheme();
  const shadows = createShadows(isDark);
  const isOpen = result.is_open_question;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, shadows.sm]}>
      <Text style={[styles.questionText, { color: colors.textPrimary }]}>{question.description}</Text>

      {isOpen ? (
        <View>
          <View style={[styles.pendingBadge, { backgroundColor: colors.warningBg, borderColor: colors.warningBorder }]}>
            <Icon name="clock" size={14} color={colors.warning} />
            <Text style={[styles.pendingText, { color: colors.warning }]}>Pendiente de revisión</Text>
          </View>
          <View style={[styles.commentBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.commentLabel, { color: colors.textMuted }]}>Tu respuesta</Text>
            <Text style={[styles.commentText, { color: colors.textSecondary }]}>{result.comment_user}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.answersWrap}>
          {question.answers.map((answer) => {
            const isChoice = answer.id === result.answer_id;
            const isCorrect = answer.id === result.correct_answer_id;
            const showCorrect = isCorrect && !result.is_correct;

            let bgColor = colors.background;
            let borderColor = colors.border;
            let textColor = colors.textSecondary;
            let fontWeight: 'normal' | '600' = 'normal';
            let prefix = '';

            if (isChoice && result.is_correct) {
              bgColor = colors.successBg;
              borderColor = colors.successBorder;
              textColor = colors.success;
              fontWeight = '600';
              prefix = '✓  ';
            } else if (isChoice && !result.is_correct) {
              bgColor = colors.errorBg;
              borderColor = colors.errorBorder;
              textColor = colors.error;
              fontWeight = '600';
              prefix = '✗  ';
            } else if (showCorrect) {
              bgColor = colors.successBg;
              borderColor = colors.successBorder;
              textColor = colors.success;
              fontWeight = '600';
              prefix = '✓  ';
            }

            return (
              <View 
                key={answer.id} 
                style={[styles.answer, { backgroundColor: bgColor, borderColor }]}
              >
                <Text style={[styles.answerText, { color: textColor, fontWeight }]}>
                  {prefix}{answer.description}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.xl,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    marginHorizontal: 16,
  },
  questionText: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
    marginBottom: 12,
  },
  answersWrap: {
    gap: 4,
  },
  answer: {
    borderWidth: 1.5,
    borderRadius: Radii.md,
    padding: 12,
  },
  answerText: {
    fontSize: 15,
    lineHeight: 20,
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.md,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  pendingText: {
    fontSize: 13,
    fontWeight: '500',
  },
  commentBox: {
    borderRadius: Radii.md,
    padding: 12,
    borderWidth: 1,
  },
  commentLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  commentText: {
    fontSize: 15,
    lineHeight: 21,
  },
});
