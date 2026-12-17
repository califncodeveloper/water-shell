/**
 * Water Shell — Map Pin Picker
 *
 * Fixed centre pin over a draggable Leaflet map (rendered in a WebView).
 * Tiles: Geoapify when EXPO_PUBLIC_GEOAPIFY_API_KEY is set, otherwise OpenStreetMap
 * (light use only — see OSM tile policy). Attribution is always shown.
 */

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useThemedStyles, ThemeColors, spacing, radius, typography } from '@/theme';

export interface PinCoords {
  latitude: number;
  longitude: number;
}

interface Props {
  visible: boolean;
  initial: PinCoords | null;
  onClose: () => void;
  onConfirm: (coords: PinCoords) => void;
}

/** Tambaram, Chennai — used when no coordinates are known yet. */
const DEFAULT_CENTER: PinCoords = { latitude: 12.9249, longitude: 80.1 };

const GEOAPIFY_KEY = process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY ?? '';

function buildHtml(center: PinCoords): string {
  const tiles = GEOAPIFY_KEY
    ? `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(GEOAPIFY_KEY)}`
    : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution = GEOAPIFY_KEY
    ? '© <a href="https://www.geoapify.com/">Geoapify</a> © OpenStreetMap contributors'
    : '© OpenStreetMap contributors';
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0}
#pin{position:absolute;left:50%;top:50%;width:0;height:0;z-index:1000;pointer-events:none}
#pin:after{content:'';position:absolute;left:-12px;top:-34px;width:24px;height:24px;background:#D32F2F;border:3px solid #fff;
border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.4)}</style></head>
<body><div id="m"></div><div id="pin"></div><script>
var m=L.map('m',{zoomControl:true}).setView([${center.latitude},${center.longitude}],17);
L.tileLayer(${JSON.stringify(tiles)},{maxZoom:19,attribution:${JSON.stringify(attribution)}}).addTo(m);
function send(){var c=m.getCenter();window.ReactNativeWebView.postMessage(JSON.stringify({lat:c.lat,lng:c.lng}));}
m.on('moveend',send);send();
</script></body></html>`;
}

function parseMessage(raw: string): PinCoords | null {
  try {
    const d = JSON.parse(raw) as { lat?: unknown; lng?: unknown };
    if (typeof d.lat !== 'number' || typeof d.lng !== 'number') return null;
    if (Math.abs(d.lat) > 90 || Math.abs(d.lng) > 180) return null;
    return { latitude: d.lat, longitude: d.lng };
  } catch {
    return null;
  }
}

export function MapPinPickerModal({ visible, initial, onClose, onConfirm }: Props) {
  const styles = useThemedStyles(createStyles);
  const [picked, setPicked] = useState<PinCoords | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // Rebuild only when opened, so dragging never reloads the page.
  const html = useMemo(() => buildHtml(initial ?? DEFAULT_CENTER), [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMessage = (e: WebViewMessageEvent) => {
    const coords = parseMessage(e.nativeEvent.data);
    if (coords) setPicked(coords);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close map">
            <Ionicons name="close" size={24} style={styles.icon} />
          </TouchableOpacity>
          <Text style={styles.title}>Drop pin on delivery location</Text>
        </View>

        {loadFailed ? (
          <View style={styles.center}>
            <Text style={styles.hint}>Map could not load. Check your internet connection and try again.</Text>
          </View>
        ) : (
          <WebView
            source={{ html }}
            originWhitelist={['*']}
            onMessage={onMessage}
            onError={() => setLoadFailed(true)}
            onHttpError={() => setLoadFailed(true)}
            startInLoadingState
            renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} />}
            style={styles.map}
          />
        )}

        <View style={styles.footer}>
          <Text style={styles.hint}>Move the map so the pin sits on your doorstep.</Text>
          <TouchableOpacity
            style={[styles.confirm, !picked && styles.confirmDisabled]}
            disabled={!picked}
            onPress={() => picked && onConfirm(picked)}
            accessibilityRole="button"
            accessibilityLabel="Confirm pin location"
          >
            <Text style={styles.confirmText}>Confirm location</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
    icon: { color: colors.text },
    title: { ...typography.heading3, color: colors.text },
    map: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
    footer: { padding: spacing.md, gap: spacing.sm },
    hint: { ...typography.labelSmall, color: colors.textSecondary, textAlign: 'center' },
    confirm: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' },
    confirmDisabled: { opacity: 0.5 },
    confirmText: { ...typography.labelSmall, color: colors.white, fontWeight: '700' },
  });
