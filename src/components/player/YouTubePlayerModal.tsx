import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  Linking,
  Share,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useTheme } from '../../context/ThemeContext';
import { useLearning } from '../../context/LearningContext';
import { useYouTube } from '../../context/YouTubeContext';
import { YouTubeVideo, YOUTUBE_CHANNEL } from '../../data/youtubeVideos';
import { findRelatedCourse } from '../../services/youtubeService';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { getSafeImageSource } from '../../utils/imageUtils';
import { shape } from '../../theme/shapes';
import { buildLessonVideoHtml } from './videoEmbedHtml';

import { SpringPressable } from '../common/SpringPressable';

interface YouTubePlayerModalProps {
  visible: boolean;
  video: YouTubeVideo | null;
  onClose: () => void;
  onSelectVideo?: (video: YouTubeVideo) => void;
  onNavigateToCourse?: (courseId: string) => void;
  onMinimize?: () => void;
}

export const YouTubePlayerModal: React.FC<YouTubePlayerModalProps> = ({
  visible,
  video,
  onClose,
  onSelectVideo,
  onNavigateToCourse,
  onMinimize,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [isManualLandscape, setIsManualLandscape] = useState<boolean>(false);
  const isLandscape = windowWidth > windowHeight || isManualLandscape;
  const playerWidth = isLandscape ? windowWidth : windowWidth - 24;
  const playerHeight = isLandscape ? windowHeight : Math.round((playerWidth * 9) / 16);
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { courses } = useLearning();
  const { videos, isSaved, toggleSaveVideo, minimizePlayer } = useYouTube();
  const [currentVideo, setCurrentVideo] = useState<YouTubeVideo | null>(video);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [playerLoading, setPlayerLoading] = useState<boolean>(true);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const webViewRef = useRef<any>(null);
  const hasPlayerReadyRef = useRef<boolean>(false);
  const loadingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLoadingTimeout = () => {
    if (loadingTimeoutRef.current) {
      clearTimeout(loadingTimeoutRef.current);
      loadingTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearLoadingTimeout();
    };
  }, []);

  // Sync state if prop changes
  React.useEffect(() => {
    if (video) {
      setCurrentVideo(video);
      setPlaybackSpeed(1);
      setPlayerError(null);
      setReloadKey(0);
    }
  }, [video]);

  const cleanVideoId = React.useMemo(() => {
    if (!currentVideo?.id) return '';
    const match =
      currentVideo.id.match(
        /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
      ) ||
      (currentVideo.url
        ? currentVideo.url.match(
            /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
          )
        : null);
    return match && match[1] ? match[1] : currentVideo.id.trim();
  }, [currentVideo?.id, currentVideo?.url]);

  const videoHtml = React.useMemo(() => {
    if (!cleanVideoId) return '';
    return buildLessonVideoHtml(
      undefined,
      `https://www.youtube.com/watch?v=${encodeURIComponent(cleanVideoId)}`,
      0,
      1
    );
  }, [cleanVideoId]);

  useEffect(() => {
    if (!visible || !cleanVideoId || Platform.OS === 'web') return;
    hasPlayerReadyRef.current = false;
    setPlayerError(null);
    setPlayerLoading(true);
    clearLoadingTimeout();
    loadingTimeoutRef.current = setTimeout(() => {
      setPlayerLoading(false);
      if (!hasPlayerReadyRef.current) {
        setPlayerError('Video player took too long to respond. Tap below to watch in YouTube.');
      }
    }, 12000);
    return () => {
      clearLoadingTimeout();
    };
  }, [visible, cleanVideoId, reloadKey]);

  const handleSetSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    const cleanRate = Number.isFinite(speed) && speed > 0 ? speed : 1;
    webViewRef.current?.injectJavaScript?.(
      `window.__TS_PLAYER__ && window.__TS_PLAYER__.setRate(${cleanRate}); true;`
    );
  };

  if (!currentVideo) {
    return null;
  }

  const saved = isSaved(currentVideo.id);
  const relatedCourse = findRelatedCourse(currentVideo, courses);
  const relatedVideos = videos.filter((v) => v.id !== currentVideo.id);

  const handleShare = async () => {
    try {
      await Share.share({
        title: currentVideo.title,
        message: `${currentVideo.title}\n\nWatch on Thriving Skills YouTube: ${currentVideo.url}`,
        url: currentVideo.url,
      });
    } catch {
      // Ignored
    }
  };

  const handleOpenYouTube = () => {
    Linking.openURL(currentVideo.url).catch(() => {});
  };

  const handleOpenChannel = () => {
    Linking.openURL(YOUTUBE_CHANNEL.url).catch(() => {});
  };

  const handleSelectRelated = (v: YouTubeVideo) => {
    setCurrentVideo(v);
    setPlaybackSpeed(1);
    setPlayerError(null);
    setReloadKey(0);
    if (onSelectVideo) {
      onSelectVideo(v);
    }
  };

  const handleMinimize = () => {
    if (onMinimize) {
      onMinimize();
    } else {
      minimizePlayer();
    }
  };

  const handleCoursePress = () => {
    if (relatedCourse && onNavigateToCourse) {
      onClose();
      onNavigateToCourse(relatedCourse.id);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header Bar (Visible in portrait mode) */}
        {!isLandscape && (
          <View
            style={[
              styles.header,
              {
                borderBottomColor: colors.border,
                backgroundColor: colors.surface,
                paddingTop: Math.max(insets.top, 12),
              },
            ]}
          >
            {/* Minimize / Down Arrow */}
            <TouchableOpacity
              style={[styles.headerBtn, { backgroundColor: isDark ? '#333' : '#E5E7EB' }]}
              onPress={handleMinimize}
              accessibilityLabel="Minimize player"
            >
              <Ionicons name="chevron-down" size={20} color={colors.text} />
            </TouchableOpacity>

            <View style={styles.ytBadge}>
              <Ionicons name="logo-youtube" size={18} color="#FF0000" />
              <Text style={styles.ytBadgeText}>YouTube Player</Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {/* Landscape Toggle Button */}
              <TouchableOpacity
                style={[styles.headerBtn, { backgroundColor: isDark ? '#333' : '#E5E7EB' }]}
                onPress={() => {
                  triggerHaptic('light');
                  setIsManualLandscape(!isManualLandscape);
                }}
                accessibilityLabel="Enter landscape mode"
              >
                <Ionicons name="scan-outline" size={18} color={colors.text} />
              </TouchableOpacity>

              {/* Close Button */}
              <TouchableOpacity
                style={[styles.headerBtn, { backgroundColor: isDark ? '#333' : '#E5E7EB' }]}
                onPress={onClose}
                accessibilityLabel="Close player"
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Player Section (16:9 in portrait with padding, Full-Bleed in landscape) */}
        <View style={!isLandscape && styles.playerWrapperPortrait}>
          <View
            style={[
              styles.playerContainer,
              isLandscape ? styles.playerContainerLandscape : styles.playerContainerPortrait,
              { width: playerWidth, height: playerHeight },
            ]}
          >
            {Platform.OS === 'web' ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(cleanVideoId)}?autoplay=1&playsinline=1&rel=0&fs=0`}
                style={{ width: '100%', height: '100%', border: 'none' }}
                allow="autoplay; encrypted-media"
              />
            ) : (
              <View style={{ width: playerWidth, height: playerHeight, position: 'relative' }}>
                <WebView
                  key={`yt-wv-${cleanVideoId}-${reloadKey}`}
                  ref={webViewRef}
                  source={{ html: videoHtml, baseUrl: 'https://thrivingskill.com' }}
                  style={{ width: '100%', height: '100%', backgroundColor: '#000000' }}
                  allowFileAccess={false}
                  allowUniversalAccessFromFileURLs={false}
                  allowsFullscreenVideo={false}
                  javaScriptEnabled
                  domStorageEnabled
                  mediaPlaybackRequiresUserAction={false}
                  allowsInlineMediaPlayback
                  originWhitelist={['https://*']}
                  mixedContentMode="never"
                  thirdPartyCookiesEnabled={true}
                  setSupportMultipleWindows={false}
                  allowsProtectedMedia={true}
                  onMessage={(event: any) => {
                    const raw = event?.nativeEvent?.data;
                    if (!raw || typeof raw !== 'string') return;
                    try {
                      const msg = JSON.parse(raw);
                      if (!msg || typeof msg.type !== 'string') return;
                      if (
                        msg.type === 'VIDEO_LOADED' ||
                        msg.type === 'PLAY_STATE' ||
                        msg.type === 'PROGRESS'
                      ) {
                        hasPlayerReadyRef.current = true;
                        clearLoadingTimeout();
                        setPlayerLoading(false);
                        if (msg.type === 'VIDEO_LOADED' && playbackSpeed !== 1) {
                          webViewRef.current?.injectJavaScript?.(
                            `window.__TS_PLAYER__ && window.__TS_PLAYER__.setRate(${playbackSpeed}); true;`
                          );
                        }
                      } else if (msg.type === 'VIDEO_ERROR') {
                        clearLoadingTimeout();
                        setPlayerLoading(false);
                        setPlayerError(msg.message || 'Unable to load YouTube video.');
                      }
                    } catch {
                      // Ignore malformed WebView bridge payloads
                    }
                  }}
                  onError={() => {
                    clearLoadingTimeout();
                    setPlayerLoading(false);
                    setPlayerError('Connection to YouTube player interrupted.');
                  }}
                  onHttpError={(ev: any) => {
                    const status = ev?.nativeEvent?.statusCode;
                    if (status && status >= 400) {
                      clearLoadingTimeout();
                      setPlayerLoading(false);
                      setPlayerError(`YouTube stream returned HTTP ${status}.`);
                    }
                  }}
                />
                {playerLoading && !playerError && (
                  <View style={styles.playerLoadingOverlay} pointerEvents="none">
                    <ActivityIndicator size="small" color="#FF0000" />
                    <Text style={styles.playerLoadingText}>Loading video...</Text>
                  </View>
                )}
                {playerError && (
                  <View style={styles.playerErrorOverlay}>
                    <Ionicons name="play-circle-outline" size={36} color="#EF4444" />
                    <Text style={styles.playerErrorText}>
                      {playerError.includes('150') ||
                      playerError.includes('152') ||
                      playerError.includes('153') ||
                      playerError.toLowerCase().includes('restricts embedded')
                        ? 'Protected YouTube Masterclass'
                        : 'Playback Alert'}
                    </Text>
                    <Text style={styles.playerErrorSubtext}>{playerError}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <SpringPressable
                        style={[styles.errorOpenBtn, { backgroundColor: '#102F53' }]}
                        onPress={() => {
                          triggerHaptic('light');
                          setPlayerError(null);
                          setReloadKey((k) => k + 1);
                        }}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel="Retry loading YouTube video"
                      >
                        <Ionicons name="refresh" size={16} color="#FFFFFF" />
                        <Text style={styles.errorOpenBtnText}>Retry</Text>
                      </SpringPressable>
                      <TouchableOpacity
                        style={styles.errorOpenBtn}
                        onPress={handleOpenYouTube}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel="Open and play video in YouTube app"
                      >
                        <Ionicons name="logo-youtube" size={16} color="#FFFFFF" />
                        <Text style={styles.errorOpenBtnText}>Watch in YouTube</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}
            {/* Floating Exit Landscape button when in landscape mode */}
            {isLandscape && (
              <TouchableOpacity
                style={styles.floatingLandscapeExitBtn}
                onPress={() => {
                  triggerHaptic('light');
                  setIsManualLandscape(false);
                }}
                accessibilityLabel="Exit landscape mode"
              >
                <Ionicons name="contract-outline" size={16} color="#FFFFFF" />
                <Text style={styles.floatingLandscapeExitText}>Exit Landscape</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {!isLandscape && (
          <>
            {/* Fast YouTube App Fallback Bar */}
            <TouchableOpacity
              style={[styles.quickYtFallback, { backgroundColor: isDark ? '#27272A' : '#FEF2F2' }]}
              onPress={handleOpenYouTube}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open video in external YouTube app"
            >
              <Ionicons name="logo-youtube" size={15} color="#FF0000" />
              <Text style={[styles.quickYtFallbackText, { color: isDark ? '#FCA5A5' : '#DC2626' }]}>
                Having playback trouble? Tap to open in YouTube app
              </Text>
              <Ionicons name="open-outline" size={13} color="#FF0000" />
            </TouchableOpacity>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(insets.bottom + 20, 40) },
              ]}
            >
              {/* Video Metadata Card */}
              <View
                style={[
                  styles.metaCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.videoTitle, { color: colors.text }]}>
                  {currentVideo.title}
                </Text>

                <View style={styles.statsRow}>
                  {currentVideo.duration ? (
                    <View style={styles.statBadge}>
                      <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                      <Text style={[styles.statText, { color: colors.textMuted }]}>
                        {currentVideo.duration}
                      </Text>
                    </View>
                  ) : null}

                  {currentVideo.views ? (
                    <View style={styles.statBadge}>
                      <Ionicons name="eye-outline" size={13} color={colors.textMuted} />
                      <Text style={[styles.statText, { color: colors.textMuted }]}>
                        {currentVideo.views}
                      </Text>
                    </View>
                  ) : null}

                  {currentVideo.published ? (
                    <View style={styles.statBadge}>
                      <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
                      <Text style={[styles.statText, { color: colors.textMuted }]}>
                        {currentVideo.published}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Action Buttons Row */}
                <View style={styles.actionRow}>
                  {/* Save to Watch Later Toggle */}
                  <SpringPressable
                    style={[
                      styles.saveBtn,
                      saved
                        ? { backgroundColor: '#102F53', borderColor: '#102F53' }
                        : { backgroundColor: colors.background, borderColor: colors.border },
                    ]}
                    onPress={() => toggleSaveVideo(currentVideo.id)}
                    accessibilityRole="button"
                    accessibilityLabel={saved ? 'Remove from watch later' : 'Save to watch later'}
                  >
                    <Ionicons
                      name={saved ? 'bookmark' : 'bookmark-outline'}
                      size={16}
                      color={saved ? '#FFFFFF' : colors.text}
                    />
                    <Text
                      style={[
                        styles.saveBtnText,
                        {
                          color: saved ? '#FFFFFF' : colors.text,
                          fontWeight: saved ? '700' : '600',
                        },
                      ]}
                    >
                      {saved ? 'Saved' : 'Watch Later'}
                    </Text>
                  </SpringPressable>

                  {/* Share */}
                  <TouchableOpacity
                    style={[
                      styles.shareBtn,
                      { borderColor: colors.border, backgroundColor: colors.background },
                    ]}
                    onPress={handleShare}
                    accessibilityRole="button"
                    accessibilityLabel="Share video"
                  >
                    <Ionicons name="share-social-outline" size={16} color={colors.text} />
                    <Text style={[styles.shareBtnText, { color: colors.text }]}>Share</Text>
                  </TouchableOpacity>

                  {/* Open in YouTube */}
                  <TouchableOpacity
                    style={styles.openYouTubeBtn}
                    onPress={handleOpenYouTube}
                    accessibilityRole="button"
                    accessibilityLabel="Open in YouTube"
                  >
                    <Ionicons name="logo-youtube" size={16} color="#FFFFFF" />
                    <Text style={styles.openYouTubeText}>YouTube</Text>
                  </TouchableOpacity>
                </View>

                {/* Playback Speed Controls */}
                <View style={[styles.speedRow, { borderTopColor: colors.border }]}>
                  <View style={styles.speedLabelWrapper}>
                    <Ionicons name="speedometer-outline" size={14} color={colors.textMuted} />
                    <Text style={[styles.speedLabel, { color: colors.textMuted }]}>Speed</Text>
                  </View>
                  <View style={styles.speedPills}>
                    {[0.75, 1, 1.25, 1.5, 2].map((spd) => {
                      const isActive = playbackSpeed === spd;
                      return (
                        <TouchableOpacity
                          key={spd}
                          style={[
                            styles.speedPill,
                            {
                              backgroundColor: isActive
                                ? colors.primary
                                : isDark
                                  ? '#2C2C2E'
                                  : '#F3F4F6',
                              borderColor: isActive ? colors.primary : colors.border,
                            },
                          ]}
                          onPress={() => handleSetSpeed(spd)}
                          accessibilityLabel={`Set playback speed to ${spd}x`}
                        >
                          <Text
                            style={[
                              styles.speedPillText,
                              {
                                color: isActive ? colors.onPrimary : colors.text,
                                fontWeight: isActive ? '800' : '600',
                              },
                            ]}
                          >
                            {spd === 1 ? '1.0x' : `${spd}x`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Course Cross-Linking Card (Free-to-Paid Conversion) */}
              {relatedCourse && onNavigateToCourse && (
                <View
                  style={[
                    styles.coursePromoCard,
                    {
                      backgroundColor: isDark ? '#16283C' : '#EEF6FF',
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <View style={styles.promoHeaderRow}>
                    <View style={styles.badgePill}>
                      <Ionicons name="school" size={13} color="#059669" />
                      <Text style={styles.badgePillText}>FULL ACCREDITED COURSE</Text>
                    </View>
                    <Text style={styles.certificateTag}>Includes Certificate</Text>
                  </View>

                  <Text style={[styles.coursePromoTitle, { color: colors.text }]}>
                    {relatedCourse.title}
                  </Text>
                  <Text
                    style={[styles.coursePromoSub, { color: colors.textMuted }]}
                    numberOfLines={2}
                  >
                    {relatedCourse.subtitle}
                  </Text>

                  <View style={styles.courseMetaRow}>
                    {typeof relatedCourse.rating === 'number' && relatedCourse.rating > 0 && (
                      <>
                        <View style={styles.courseMetaItem}>
                          <Ionicons name="star" size={13} color={colors.starColor} />
                          <Text style={[styles.courseMetaText, { color: colors.text }]}>
                            {relatedCourse.rating}
                          </Text>
                        </View>
                        <Text style={styles.courseMetaDot}>•</Text>
                      </>
                    )}
                    <View style={styles.courseMetaItem}>
                      <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                      <Text style={[styles.courseMetaText, { color: colors.textMuted }]}>
                        {relatedCourse.durationHours} hrs
                      </Text>
                    </View>
                    {typeof relatedCourse.enrolledCount === 'number' &&
                      relatedCourse.enrolledCount > 0 && (
                        <>
                          <Text style={styles.courseMetaDot}>•</Text>
                          <View style={styles.courseMetaItem}>
                            <Ionicons name="people-outline" size={13} color={colors.textMuted} />
                            <Text style={[styles.courseMetaText, { color: colors.textMuted }]}>
                              {relatedCourse.enrolledCount} enrolled
                            </Text>
                          </View>
                        </>
                      )}
                  </View>

                  <SpringPressable
                    style={styles.viewCourseBtn}
                    onPress={handleCoursePress}
                    accessibilityRole="button"
                    accessibilityLabel="Enroll in full course and syllabus"
                  >
                    <Text style={styles.viewCourseBtnText}>Enroll in Full Course & Syllabus</Text>
                    <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                  </SpringPressable>
                </View>
              )}

              {/* Channel Banner */}
              <TouchableOpacity
                style={[
                  styles.channelCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={handleOpenChannel}
                accessibilityRole="button"
                accessibilityLabel={`Visit ${YOUTUBE_CHANNEL.name} channel`}
              >
                <View style={styles.channelAvatar}>
                  <Ionicons name="logo-youtube" size={24} color="#FF0000" />
                </View>
                <View style={styles.channelInfo}>
                  <Text style={[styles.channelName, { color: colors.text }]}>
                    {YOUTUBE_CHANNEL.name}
                  </Text>
                  <Text style={[styles.channelHandle, { color: colors.textMuted }]}>
                    {YOUTUBE_CHANNEL.handle}
                  </Text>
                </View>
                <View style={styles.subscribeBtn}>
                  <Text style={styles.subscribeText}>Visit Channel</Text>
                </View>
              </TouchableOpacity>

              {/* More Videos from Channel */}
              <View style={styles.relatedSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    More Masterclasses
                  </Text>
                  <Text style={[styles.sectionCount, { color: colors.textMuted }]}>
                    {relatedVideos.length} videos
                  </Text>
                </View>

                {relatedVideos.slice(0, 15).map((rel) => {
                  return (
                    <TouchableOpacity
                      key={rel.id}
                      style={[
                        styles.relatedCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                      onPress={() => handleSelectRelated(rel)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Play masterclass: ${rel.title}`}
                    >
                      <View style={styles.relatedThumbContainer}>
                        <Image
                          accessible={false}
                          source={getSafeImageSource(rel.thumbnail)}
                          style={styles.relatedThumb}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          transition={150}
                          {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
                        />
                        {rel.duration ? (
                          <View style={styles.relatedDurationBadge}>
                            <Text style={styles.durationBadgeText}>{rel.duration}</Text>
                          </View>
                        ) : null}
                        <View style={styles.playOverlayMini}>
                          <Ionicons name="play" size={14} color="#FFFFFF" />
                        </View>
                      </View>

                      <View style={styles.relatedContent}>
                        <Text
                          style={[styles.relatedTitle, { color: colors.text }]}
                          numberOfLines={2}
                        >
                          {rel.title}
                        </Text>
                        <View style={styles.relatedMeta}>
                          {rel.views ? (
                            <Text style={[styles.relatedMetaText, { color: colors.textMuted }]}>
                              {rel.views}
                            </Text>
                          ) : null}
                          {rel.views && rel.published ? (
                            <Text style={[styles.relatedMetaDot, { color: colors.textMuted }]}>
                              •
                            </Text>
                          ) : null}
                          {rel.published ? (
                            <Text style={[styles.relatedMetaText, { color: colors.textMuted }]}>
                              {rel.published}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ytBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  ytBadgeText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FF0000',
  },
  playerWrapperPortrait: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  playerContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#0F192C',
  },
  playerContainerPortrait: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  playerContainerLandscape: {
    width: '100%',
    height: '100%',
    borderRadius: 0,
  },
  floatingLandscapeExitBtn: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 47, 83, 0.85)',
    borderWidth: 1,
    borderColor: '#E34234',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: shape.full,
    zIndex: 100,
  },
  floatingLandscapeExitText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  playerLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0F192C',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  playerLoadingText: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  quickYtFallback: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  quickYtFallbackText: {
    fontSize: 12,
    fontWeight: '600',
  },
  playerErrorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  playerErrorText: {
    color: '#F87171',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  playerErrorSubtext: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    marginHorizontal: 16,
    marginBottom: 4,
  },
  errorOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 4,
  },
  errorOpenBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  metaCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  videoTitle: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
  },
  saveBtnText: {
    fontSize: 13,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
  },
  shareBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  openYouTubeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: shape.medium,
    backgroundColor: '#FF0000',
  },
  openYouTubeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  // Speed Row
  speedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  speedLabelWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speedLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  speedPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  speedPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: shape.small,
    borderWidth: 1,
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedPillText: {
    fontSize: 11,
  },
  // Course Cross-Linking Card
  coursePromoCard: {
    padding: 16,
    borderRadius: shape.large,
    borderWidth: 1.5,
    gap: 8,
  },
  promoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
    gap: 8,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(5, 150, 105, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: shape.extraSmall,
    flexShrink: 1,
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  certificateTag: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
    flexShrink: 0,
  },
  coursePromoTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  coursePromoSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  courseMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  courseMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  courseMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  courseMetaDot: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  viewCourseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#102F53',
    paddingVertical: 10,
    borderRadius: shape.medium,
    marginTop: 6,
  },
  viewCourseBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  // Channel Card
  channelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: shape.large,
    borderWidth: 1,
    gap: 12,
  },
  channelAvatar: {
    width: 44,
    height: 44,
    borderRadius: shape.full,
    backgroundColor: 'rgba(255, 0, 0, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelInfo: {
    flex: 1,
  },
  channelName: {
    fontSize: 15,
    fontWeight: '700',
  },
  channelHandle: {
    fontSize: 12,
    marginTop: 2,
  },
  subscribeBtn: {
    backgroundColor: '#102F53',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: shape.small,
  },
  subscribeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  relatedSection: {
    marginTop: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionCount: {
    fontSize: 12,
  },
  relatedCard: {
    flexDirection: 'row',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  relatedThumbContainer: {
    width: 120,
    height: 68,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0F192C',
  },
  relatedThumb: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  relatedDurationBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  durationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  playOverlayMini: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -12 }, { translateY: -12 }],
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  relatedContent: {
    flex: 1,
    justifyContent: 'center',
  },
  relatedTitle: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
    marginBottom: 4,
  },
  relatedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  relatedMetaText: {
    fontSize: 11,
  },
  relatedMetaDot: {
    fontSize: 11,
  },
});
