import React from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './ui/Icon';

interface Props {
  visible: boolean;
  uri: string;
  accessibilityLabel?: string;
  onClose: () => void;
}

const MAX_ZOOM = 4;

/**
 * Full-screen image viewer: shows the whole image (contain) on a black
 * background. Closes with the ✕ button, a tap on the image, or Android back.
 * Pinch-to-zoom works on iOS (ScrollView zoom); Android shows it fitted.
 */
export default function ImageViewerModal({ visible, uri, accessibilityLabel, onClose }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <View style={styles.backdrop}>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.center}
          maximumZoomScale={Platform.OS === 'ios' ? MAX_ZOOM : 1}
          minimumZoomScale={1}
          centerContent
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="Cerrar imagen">
            <Image
              source={{ uri }}
              style={styles.image}
              resizeMode="contain"
              accessibilityLabel={accessibilityLabel}
            />
          </Pressable>
        </ScrollView>

        <Pressable
          onPress={onClose}
          style={[styles.closeBtn, { top: insets.top + 12 }]}
          accessibilityRole="button"
          accessibilityLabel="Cerrar imagen"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Icon name="x" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#000',
  },
  fill: {
    flex: 1,
  },
  center: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});
