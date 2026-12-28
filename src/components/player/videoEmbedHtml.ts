export interface WebViewPlayerController {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  setPlaybackRate: (rate: number) => void;
}

function appendOrReplaceQueryParams(url: string, params: Record<string, string>): string {
  const decodedUrl = url.replace(/&amp;/gi, '&');
  const hashSplit = decodedUrl.split('#');
  const baseWithQuery = hashSplit[0];
  const fragment = hashSplit[1] ? `#${hashSplit[1]}` : '';
  const qIdx = baseWithQuery.indexOf('?');
  const base = qIdx >= 0 ? baseWithQuery.slice(0, qIdx) : baseWithQuery;
  const rawQuery = qIdx >= 0 ? baseWithQuery.slice(qIdx + 1) : '';
  const searchParams = new URLSearchParams(rawQuery);
  searchParams.delete('controls');
  Object.entries(params).forEach(([key, val]) => {
    if (!searchParams.has(key)) {
      searchParams.set(key, val);
    }
  });
  const qs = searchParams.toString();
  return `${base}${qs ? `?${qs}` : ''}${fragment}`;
}

/**
 * Builds sanitized embed HTML for lesson videos with bidirectional Vimeo/YouTube/HTML5
 * playback telemetry, resume-seek support, and strict HTTPS origin guards.
 */
export function buildLessonVideoHtml(
  activeVideoIntro?: string,
  activeVideoUrl?: string,
  initialSeekSeconds: number = 0,
  initialPlaybackRate: number = 1
): string {
  let embedMarkup = '';
  let detectedHost: 'vimeo' | 'youtube' | 'video' | 'other' = 'other';

  if (activeVideoIntro && activeVideoIntro.includes('<iframe')) {
    const iframeSrcMatch = activeVideoIntro.match(/src=["']([^"']+)["']/i);
    const rawSrc = (iframeSrcMatch?.[1] || '')
      .replace(/&amp;|&#0*38;/gi, '&')
      .replace(/&quot;/gi, '"')
      .trim();
    const isSafeIframe =
      Boolean(iframeSrcMatch) && /^(https:)?\/\//i.test(rawSrc) && !/javascript:/i.test(rawSrc);
    if (isSafeIframe) {
      let normalizedSrc = rawSrc.replace(/^\/\//, 'https://');
      if (normalizedSrc.includes('vimeo.com')) {
        detectedHost = 'vimeo';
        normalizedSrc = appendOrReplaceQueryParams(normalizedSrc, {
          autoplay: '1',
          playsinline: '1',
          title: '0',
          byline: '0',
          portrait: '0',
          dnt: '1',
          pip: '0',
        });
      } else if (
        normalizedSrc.includes('youtube.com') ||
        normalizedSrc.includes('youtube-nocookie.com')
      ) {
        detectedHost = 'youtube';
        normalizedSrc = appendOrReplaceQueryParams(normalizedSrc, {
          autoplay: '1',
          controls: '1',
          playsinline: '1',
          modestbranding: '1',
          rel: '0',
          enablejsapi: '1',
          origin: 'https://thrivingskill.com',
        });
      }
      const escapedSrc = normalizedSrc.replace(/"/g, '&quot;');
      if (escapedSrc) {
        embedMarkup = `<iframe id="tsPlayerFrame" title="Course video player" src="${escapedSrc}" width="100%" height="100%" frameborder="0" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; encrypted-media" allowfullscreen style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;"></iframe>`;
      }
    }
  } else if (activeVideoUrl) {
    if (activeVideoUrl.includes('vimeo.com')) {
      detectedHost = 'vimeo';
      let vSrc = activeVideoUrl;
      if (!activeVideoUrl.includes('player.vimeo.com/video/')) {
        const vMatch = activeVideoUrl.match(/vimeo\.com\/(\d+)/);
        const vId = vMatch ? vMatch[1] : '';
        vSrc = vId ? `https://player.vimeo.com/video/${vId}` : '';
      }
      if (vSrc && vSrc.startsWith('https://')) {
        const vUrlWithParams = appendOrReplaceQueryParams(vSrc, {
          autoplay: '1',
          playsinline: '1',
          title: '0',
          byline: '0',
          portrait: '0',
          dnt: '1',
          pip: '0',
        });
        const escapedVimeoUrl = vUrlWithParams.replace(/"/g, '&quot;');
        embedMarkup = `<iframe id="tsPlayerFrame" title="Course video player" src="${escapedVimeoUrl}" width="100%" height="100%" frameborder="0" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; encrypted-media" allowfullscreen style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;"></iframe>`;
      }
    } else if (activeVideoUrl.includes('youtube.com') || activeVideoUrl.includes('youtu.be')) {
      detectedHost = 'youtube';
      let ytId = '';
      const yMatch = activeVideoUrl.match(
        /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
      );
      if (yMatch && yMatch[1]) ytId = yMatch[1];
      const ytSrc = ytId
        ? `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&controls=1&playsinline=1&modestbranding=1&rel=0&enablejsapi=1&origin=https://thrivingskill.com`
        : appendOrReplaceQueryParams(activeVideoUrl, {
            autoplay: '1',
            controls: '1',
            playsinline: '1',
            enablejsapi: '1',
            origin: 'https://thrivingskill.com',
          });
      if (ytSrc.startsWith('https://')) {
        const escapedYtUrl = ytSrc.replace(/"/g, '&quot;');
        embedMarkup = `<iframe id="tsPlayerFrame" title="Course video player" src="${escapedYtUrl}" width="100%" height="100%" frameborder="0" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; encrypted-media" allowfullscreen style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;"></iframe>`;
      }
    } else if (activeVideoUrl.match(/\.(mp4|m3u8|mpd|webm)($|\?)/i)) {
      detectedHost = 'video';
      if (activeVideoUrl.startsWith('https://')) {
        const escapedMediaUrl = activeVideoUrl.replace(/"/g, '&quot;');
        embedMarkup = `<video id="media3Player" src="${escapedMediaUrl}" controls playsinline webkit-playsinline autoplay style="position:absolute;top:0;left:0;width:100%;height:100%;object-fit:contain;background:#000;"></video>`;
      } else {
        embedMarkup = `<div style="color:#FFF;font-family:system-ui,sans-serif;text-align:center;padding:40px 20px;"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2" style="margin-bottom:8px;"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><div>Secure stream required (HTTPS only).</div></div>`;
      }
    } else {
      const isSafeHttps = activeVideoUrl.startsWith('https://');
      if (isSafeHttps) {
        const escapedUrl = activeVideoUrl.replace(/"/g, '&quot;');
        embedMarkup = `<iframe id="tsPlayerFrame" title="Course video player" src="${escapedUrl}" width="100%" height="100%" frameborder="0" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; encrypted-media" allowfullscreen style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;"></iframe>`;
      } else {
        embedMarkup = `<div style="color:#FFF;font-family:system-ui,sans-serif;text-align:center;padding:40px 20px;"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2" style="margin-bottom:8px;"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><div>Secure stream required (HTTPS only).</div></div>`;
      }
    }
  } else {
    embedMarkup = `<div style="color:#FFF;font-family:system-ui,sans-serif;text-align:center;padding:40px 20px;"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2" style="margin-bottom:8px;"><polygon points="5 3 19 12 5 21 5 3"/></svg><div>Video coming soon</div></div>`;
  }

  const safeInitialSeek = Math.max(0, Math.floor(initialSeekSeconds || 0));
  const safeInitialRate =
    Number.isFinite(initialPlaybackRate) && initialPlaybackRate > 0 ? initialPlaybackRate : 1;

  const sdkScriptTag =
    detectedHost === 'vimeo'
      ? '<script src="https://player.vimeo.com/api/player.js" async onerror="window.__TS_SDK_FAILED__=true;if(window.__TS_POST_ERR__)window.__TS_POST_ERR__(\'Unable to connect to Vimeo player (SSL or network blocked). Tap Retry or Open Browser.\');"></script>'
      : detectedHost === 'youtube'
        ? '<script src="https://www.youtube.com/iframe_api" async onerror="window.__TS_SDK_FAILED__=true;if(window.__TS_POST_ERR__)window.__TS_POST_ERR__(\'Unable to connect to YouTube player (SSL or network blocked). Tap Retry or Open Browser.\');"></script>'
        : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background-color: #000000;
      overflow: hidden;
    }
    .video-wrapper {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #000000;
    }
    iframe, video {
      position: absolute;
      top: 0;
      left: 0;
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      border: 0;
    }
  </style>
  ${sdkScriptTag}
</head>
<body>
  <div class="video-wrapper">
    ${embedMarkup}
  </div>
  <script>
    (function() {
      var initialSeek = ${safeInitialSeek};
      var initialRate = ${safeInitialRate};
      var resumeApplied = false;
      var vimeoPlayer = null;
      var ytPlayer = null;
      var ytPollId = null;
      var hasPlayerReady = false;

      function post(payload) {
        try {
          if (payload && (payload.type === 'VIDEO_LOADED' || payload.type === 'PLAY_STATE')) {
            hasPlayerReady = true;
          }
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
          }
        } catch (e) {}
      }

      window.__TS_POST_ERR__ = function(msg) {
        if (!hasPlayerReady) {
          post({ type: 'VIDEO_ERROR', message: msg });
        }
      };

      if (window.__TS_SDK_FAILED__) {
        window.__TS_POST_ERR__('Unable to connect to video player (SSL or network blocked). Tap Retry or Open Browser.');
      }

      window.__TS_PLAYER__ = {
        play: function() {
          try {
            if (vimeoPlayer) { vimeoPlayer.play().catch(function() {}); }
            else if (ytPlayer && ytPlayer.playVideo) { ytPlayer.playVideo(); }
            else {
              var v = document.getElementById('media3Player');
              if (v && v.play) v.play();
            }
          } catch (e) {}
        },
        pause: function() {
          try {
            if (vimeoPlayer) { vimeoPlayer.pause().catch(function() {}); }
            else if (ytPlayer && ytPlayer.pauseVideo) { ytPlayer.pauseVideo(); }
            else {
              var v = document.getElementById('media3Player');
              if (v && v.pause) v.pause();
            }
          } catch (e) {}
        },
        seekTo: function(sec) {
          var target = Math.max(0, Number(sec) || 0);
          try {
            if (vimeoPlayer) { vimeoPlayer.setCurrentTime(target).catch(function() {}); }
            else if (ytPlayer && ytPlayer.seekTo) { ytPlayer.seekTo(target, true); }
            else {
              var v = document.getElementById('media3Player');
              if (v) v.currentTime = target;
            }
          } catch (e) {}
        },
        setRate: function(rate) {
          var targetRate = Number(rate) || 1;
          try {
            if (vimeoPlayer) { vimeoPlayer.setPlaybackRate(targetRate).catch(function() {}); }
            else if (ytPlayer && ytPlayer.setPlaybackRate) { ytPlayer.setPlaybackRate(targetRate); }
            else {
              var v = document.getElementById('media3Player');
              if (v) v.playbackRate = targetRate;
            }
          } catch (e) {}
        }
      };

      function applyInitialSeekAndRate(duration) {
        if (resumeApplied) return;
        resumeApplied = true;
        if (initialSeek > 2 && (!duration || initialSeek < duration - 5)) {
          window.__TS_PLAYER__.seekTo(initialSeek);
        }
        if (initialRate && initialRate !== 1) {
          window.__TS_PLAYER__.setRate(initialRate);
        }
      }

      var videoEl = document.getElementById('media3Player');
      if (videoEl) {
        videoEl.addEventListener('loadedmetadata', function() {
          var dur = Number(videoEl.duration) || 0;
          var vw = Number(videoEl.videoWidth) || 0;
          var vh = Number(videoEl.videoHeight) || 0;
          applyInitialSeekAndRate(dur);
          post({ type: 'VIDEO_LOADED', duration: dur, videoWidth: vw, videoHeight: vh, provider: 'html5' });
        });
        videoEl.addEventListener('play', function() {
          post({ type: 'PLAY_STATE', playing: true, currentTime: Number(videoEl.currentTime) || 0, duration: Number(videoEl.duration) || 0 });
        });
        videoEl.addEventListener('pause', function() {
          post({ type: 'PLAY_STATE', playing: false, currentTime: Number(videoEl.currentTime) || 0, duration: Number(videoEl.duration) || 0 });
        });
        videoEl.addEventListener('timeupdate', function() {
          post({ type: 'PROGRESS', currentTime: Number(videoEl.currentTime) || 0, duration: Number(videoEl.duration) || 0 });
        });
        videoEl.addEventListener('ended', function() {
          post({ type: 'VIDEO_ENDED', currentTime: Number(videoEl.duration) || 0, duration: Number(videoEl.duration) || 0 });
        });
        videoEl.addEventListener('error', function() {
          post({ type: 'VIDEO_ERROR', message: 'HTML5 video stream failed to load' });
        });
      }

      function attachVimeo() {
        var frame = document.getElementById('tsPlayerFrame');
        if (!frame || !window.Vimeo || !window.Vimeo.Player || vimeoPlayer) return false;
        try {
          vimeoPlayer = new window.Vimeo.Player(frame);
          vimeoPlayer.on('loaded', function() {
            vimeoPlayer.getDuration().then(function(dur) {
              var cleanDur = Number(dur) || 0;
              applyInitialSeekAndRate(cleanDur);
              post({ type: 'VIDEO_LOADED', duration: cleanDur, provider: 'vimeo' });
            }).catch(function() {
              post({ type: 'VIDEO_LOADED', duration: 0, provider: 'vimeo' });
            });
          });
          vimeoPlayer.on('play', function(data) {
            post({ type: 'PLAY_STATE', playing: true, currentTime: (data && Number(data.seconds)) || 0, duration: (data && Number(data.duration)) || 0 });
          });
          vimeoPlayer.on('pause', function(data) {
            post({ type: 'PLAY_STATE', playing: false, currentTime: (data && Number(data.seconds)) || 0, duration: (data && Number(data.duration)) || 0 });
          });
          vimeoPlayer.on('timeupdate', function(data) {
            if (!data) return;
            post({ type: 'PROGRESS', currentTime: Number(data.seconds) || 0, duration: Number(data.duration) || 0 });
          });
          vimeoPlayer.on('ended', function(data) {
            post({ type: 'VIDEO_ENDED', currentTime: (data && Number(data.duration)) || 0, duration: (data && Number(data.duration)) || 0 });
          });
          vimeoPlayer.on('error', function(err) {
            post({ type: 'VIDEO_ERROR', message: (err && (err.message || err.name)) || 'Vimeo playback error' });
          });
          return true;
        } catch (e) {
          return false;
        }
      }

      if ('${detectedHost}' === 'vimeo') {
        var vimeoTries = 0;
        var vimeoWait = setInterval(function() {
          vimeoTries++;
          if (attachVimeo()) {
            clearInterval(vimeoWait);
          } else if (vimeoTries > 32) {
            clearInterval(vimeoWait);
            window.__TS_POST_ERR__('Vimeo player could not load on this network. Tap Retry or Open Browser.');
          }
        }, 250);
      }

      if ('${detectedHost}' === 'youtube') {
        setTimeout(function() {
          if (!ytPlayer && !hasPlayerReady) {
            window.__TS_POST_ERR__('YouTube player could not load on this network. Tap Retry or Open Browser.');
          }
        }, 8000);
        window.onYouTubeIframeAPIReady = function() {
          var frame = document.getElementById('tsPlayerFrame');
          if (!frame || !window.YT || !window.YT.Player) return;
          try {
            ytPlayer = new window.YT.Player('tsPlayerFrame', {
              events: {
                onReady: function(ev) {
                  var dur = ev && ev.target && ev.target.getDuration ? Number(ev.target.getDuration()) || 0 : 0;
                  applyInitialSeekAndRate(dur);
                  post({ type: 'VIDEO_LOADED', duration: dur, provider: 'youtube' });
                },
                onStateChange: function(ev) {
                  if (!ev) return;
                  var dur = ytPlayer && ytPlayer.getDuration ? Number(ytPlayer.getDuration()) || 0 : 0;
                  var cur = ytPlayer && ytPlayer.getCurrentTime ? Number(ytPlayer.getCurrentTime()) || 0 : 0;
                  if (ev.data === window.YT.PlayerState.PLAYING) {
                    post({ type: 'PLAY_STATE', playing: true, currentTime: cur, duration: dur });
                    if (ytPollId) clearInterval(ytPollId);
                    ytPollId = setInterval(function() {
                      if (!ytPlayer || !ytPlayer.getCurrentTime) return;
                      post({ type: 'PROGRESS', currentTime: Number(ytPlayer.getCurrentTime()) || 0, duration: Number(ytPlayer.getDuration()) || dur });
                    }, 500);
                  } else if (ev.data === window.YT.PlayerState.PAUSED) {
                    if (ytPollId) { clearInterval(ytPollId); ytPollId = null; }
                    post({ type: 'PLAY_STATE', playing: false, currentTime: cur, duration: dur });
                  } else if (ev.data === window.YT.PlayerState.ENDED) {
                    if (ytPollId) { clearInterval(ytPollId); ytPollId = null; }
                    post({ type: 'VIDEO_ENDED', currentTime: dur, duration: dur });
                  }
                },
                onError: function(ev) {
                  var code = ev && ev.data;
                  var msg = 'YouTube embed error (' + code + ')';
                  if (code === 101 || code === 150 || code === 152 || code === 153) {
                    msg = 'This YouTube video restricts embedded playback. Tap "Open Browser" to watch directly in YouTube.';
                  } else if (code === 100) {
                    msg = 'This YouTube video is unavailable or private.';
                  } else if (code === 5) {
                    msg = 'HTML5 player error on this video. Try "Open Browser".';
                  }
                  post({ type: 'VIDEO_ERROR', message: msg });
                }
              }
            });
          } catch (e) {}
        };
      }

      var genericFrame = document.getElementById('tsPlayerFrame');
      if (genericFrame) {
        genericFrame.addEventListener('load', function() {
          post({ type: 'IFRAME_READY', provider: '${detectedHost}' });
        });
      }
    })();
  </script>
</body>
</html>`;
}
