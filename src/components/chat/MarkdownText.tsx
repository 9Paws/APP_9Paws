import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

interface MarkdownTextProps {
  content: string;
}

const INLINE_TOKEN_RE =
  /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;

function renderInline(text: string, baseStyle: object): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(INLINE_TOKEN_RE.source, 'g');

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `tok-${match.index}`;

    if (token.startsWith('***') && token.endsWith('***')) {
      nodes.push(
        <Text key={key} style={[baseStyle, styles.boldItalic]}>
          {token.slice(3, -3)}
        </Text>,
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <Text key={key} style={[baseStyle, styles.bold]}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <Text key={key} style={[baseStyle, styles.strike]}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <Text key={key} style={styles.inlineCode}>
          {token.slice(1, -1)}
        </Text>,
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <Text key={key} style={[baseStyle, styles.italic]}>
          {token.slice(1, -1)}
        </Text>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        const [, label, url] = linkMatch;
        nodes.push(
          <Text
            key={key}
            style={styles.link}
            onPress={() => {
              void Linking.openURL(url).catch(() => {});
            }}
          >
            {label}
          </Text>,
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function MarkdownText({ content }: MarkdownTextProps) {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) return null;

  const blocks = normalized.split(/(```[\s\S]*?```)/g).filter(Boolean);

  return (
    <View style={styles.root}>
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const codeBody = block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trimEnd();
          return (
            <View key={`code-${bIdx}`} style={styles.codeBlock}>
              <Text style={styles.codeBlockText}>{codeBody}</Text>
            </View>
          );
        }

        const lines = block.split('\n');
        return (
          <View key={`blk-${bIdx}`} style={styles.textBlock}>
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trimEnd();
              const trimmed = line.trim();

              if (!trimmed) {
                return <View key={`sp-${lIdx}`} style={styles.spacer} />;
              }

              if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
                return <View key={`hr-${lIdx}`} style={styles.hr} />;
              }

              const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
              if (headingMatch) {
                const level = headingMatch[1].length;
                const headingStyle =
                  level === 1 ? styles.h1 : level === 2 ? styles.h2 : styles.h3;
                return (
                  <Text key={`h-${lIdx}`} style={headingStyle}>
                    {renderInline(headingMatch[2], headingStyle)}
                  </Text>
                );
              }

              const quoteMatch = trimmed.match(/^>\s?(.*)$/);
              if (quoteMatch) {
                return (
                  <View key={`q-${lIdx}`} style={styles.blockquote}>
                    <Text style={styles.blockquoteText}>
                      {renderInline(quoteMatch[1], styles.blockquoteText)}
                    </Text>
                  </View>
                );
              }

              const bulletMatch = line.match(/^\s*[-*•]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <View key={`ul-${lIdx}`} style={styles.listRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.listText}>
                      {renderInline(bulletMatch[1], styles.body)}
                    </Text>
                  </View>
                );
              }

              const orderedMatch = line.match(/^\s*(\d+)\.\s+(.+)$/);
              if (orderedMatch) {
                return (
                  <View key={`ol-${lIdx}`} style={styles.listRow}>
                    <Text style={styles.orderedNum}>{orderedMatch[1]}.</Text>
                    <Text style={styles.listText}>
                      {renderInline(orderedMatch[2], styles.body)}
                    </Text>
                  </View>
                );
              }

              return (
                <Text key={`p-${lIdx}`} style={styles.body}>
                  {renderInline(trimmed, styles.body)}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 6,
  },
  textBlock: {
    gap: 4,
  },
  spacer: {
    height: 4,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  bold: {
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#111827',
  },
  italic: {
    fontStyle: 'italic',
  },
  boldItalic: {
    fontFamily: 'BeVietnamPro_700Bold',
    fontStyle: 'italic',
    color: '#111827',
  },
  strike: {
    textDecorationLine: 'line-through',
    color: '#9CA3AF',
  },
  inlineCode: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    backgroundColor: '#FAF5EE',
    color: '#C2410C',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  link: {
    color: '#FF6B35',
    textDecorationLine: 'underline',
    fontFamily: 'BeVietnamPro_600SemiBold',
  },
  h1: {
    fontSize: 16,
    lineHeight: 23,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#111827',
    marginTop: 2,
  },
  h2: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#111827',
    marginTop: 2,
  },
  h3: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
    marginTop: 1,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 4,
    gap: 7,
  },
  bulletDot: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
  orderedNum: {
    fontSize: 13.5,
    lineHeight: 21,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
    minWidth: 16,
  },
  listText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: '#FF6B35',
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  blockquoteText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#4B5563',
  },
  hr: {
    height: 1,
    backgroundColor: '#F3EAE0',
    marginVertical: 4,
  },
  codeBlock: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 10,
  },
  codeBlockText: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
    color: '#F9FAFB',
  },
});
