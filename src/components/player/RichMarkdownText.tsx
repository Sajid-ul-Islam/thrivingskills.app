import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

interface RichMarkdownTextProps {
  content: string;
  textColor: string;
  mutedColor: string;
  isDark: boolean;
  onCopyCode?: (code: string) => void;
}

/**
 * Lightweight, zero-dependency Markdown renderer for Skill Assistant replies.
 * Supports fenced code/formula blocks (with 1-tap Copy), headings, bullet/numbered lists,
 * **bold** emphasis, and `inline code`.
 */
export const RichMarkdownText: React.FC<RichMarkdownTextProps> = ({
  content,
  textColor,
  mutedColor,
  isDark,
  onCopyCode,
}) => {
  const renderInline = (line: string, keyPrefix: string) => {
    // Split by **bold** or `code`
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((token, idx) => {
      if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
        return (
          <Text key={`${keyPrefix}-b-${idx}`} style={{ fontWeight: '700', color: textColor }}>
            {token.slice(2, -2)}
          </Text>
        );
      }
      if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
        return (
          <Text
            key={`${keyPrefix}-c-${idx}`}
            style={[
              styles.inlineCode,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(16,47,83,0.08)',
                color: isDark ? '#93C5FD' : '#102F53',
              },
            ]}
          >
            {token.slice(1, -1)}
          </Text>
        );
      }
      return <Text key={`${keyPrefix}-t-${idx}`}>{token}</Text>;
    });
  };

  // Split fenced code blocks ```...```
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <View style={styles.root}>
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment
            .slice(3, -3)
            .replace(/^\w*\n/, '')
            .trim();
          return (
            <View
              key={`code-${segIdx}`}
              style={[
                styles.codeBlock,
                {
                  backgroundColor: isDark ? '#0B1420' : '#0F172A',
                  borderColor: isDark ? '#334155' : '#1E293B',
                },
              ]}
            >
              <View style={styles.codeHeader}>
                <Text style={styles.codeLabel}>SNIPPET</Text>
                {onCopyCode && (
                  <TouchableOpacity
                    onPress={() => onCopyCode(inner)}
                    style={styles.copyCodeBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Copy code snippet"
                  >
                    <Ionicons name="copy-outline" size={12} color="#CBD5E1" />
                    <Text style={styles.copyCodeText}>Copy</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text style={styles.codeText} selectable>
                {inner}
              </Text>
            </View>
          );
        }

        const lines = segment.split('\n');
        return (
          <View key={`txt-${segIdx}`} style={styles.textGroup}>
            {lines.map((rawLine, lineIdx) => {
              const trimmed = rawLine.trim();
              if (!trimmed) {
                return <View key={`sp-${segIdx}-${lineIdx}`} style={styles.spacer} />;
              }

              // Headings
              const headingMatch = /^(#{1,3})\s+(.*)$/.exec(trimmed);
              if (headingMatch) {
                return (
                  <Text
                    key={`h-${segIdx}-${lineIdx}`}
                    style={[styles.heading, { color: textColor }]}
                    selectable
                  >
                    {renderInline(headingMatch[2], `h-${segIdx}-${lineIdx}`)}
                  </Text>
                );
              }

              // Bullet list
              const bulletMatch = /^[-*•]\s+(.*)$/.exec(trimmed);
              if (bulletMatch) {
                return (
                  <View key={`bl-${segIdx}-${lineIdx}`} style={styles.listRow}>
                    <Text style={[styles.bulletDot, { color: '#E34234' }]}>•</Text>
                    <Text style={[styles.bodyText, { color: textColor, flex: 1 }]} selectable>
                      {renderInline(bulletMatch[1], `bl-${segIdx}-${lineIdx}`)}
                    </Text>
                  </View>
                );
              }

              // Numbered list
              const numMatch = /^(\d+\.)\s+(.*)$/.exec(trimmed);
              if (numMatch) {
                return (
                  <View key={`nl-${segIdx}-${lineIdx}`} style={styles.listRow}>
                    <Text style={[styles.numLabel, { color: mutedColor }]}>{numMatch[1]}</Text>
                    <Text style={[styles.bodyText, { color: textColor, flex: 1 }]} selectable>
                      {renderInline(numMatch[2], `nl-${segIdx}-${lineIdx}`)}
                    </Text>
                  </View>
                );
              }

              return (
                <Text
                  key={`p-${segIdx}-${lineIdx}`}
                  style={[styles.bodyText, { color: textColor }]}
                  selectable
                >
                  {renderInline(trimmed, `p-${segIdx}-${lineIdx}`)}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    gap: 6,
  },
  textGroup: {
    gap: 4,
  },
  spacer: {
    height: 4,
  },
  heading: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
    marginTop: 2,
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  inlineCode: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 12.5,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingLeft: 2,
  },
  bulletDot: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '800',
  },
  numLabel: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '700',
    minWidth: 18,
  },
  codeBlock: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    marginVertical: 4,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  codeLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  copyCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  copyCodeText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
  },
  codeText: {
    color: '#F8FAFC',
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
});
