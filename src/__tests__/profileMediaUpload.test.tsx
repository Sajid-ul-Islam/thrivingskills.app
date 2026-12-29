import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { HttpClient } from '../services/api/httpClient';
import { UserService } from '../services/api/userService';
import { pickProfileImage } from '../utils/profileImagePicker';
import { FullProfileModal } from '../components/profile/FullProfileModal';
import { ProfileSettingsModal } from '../components/profile/ProfileSettingsModal';

jest.mock('@expo/vector-icons/Ionicons', () => {
  const ReactActual = require('react');
  const { Text } = require('react-native');
  return (props: any) => ReactActual.createElement(Text, null, props.name);
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../theme/responsive', () => ({
  useResponsive: () => ({ isTablet: false }),
}));

const mockColors = {
  surfaceCard: '#FFFFFF',
  surfaceSubtle: '#F5F7FA',
  border: '#E2E8F0',
  borderSubtle: '#E2E8F0',
  text: '#102F53',
  textMuted: '#64748B',
  primary: '#102F53',
  onPrimary: '#FFFFFF',
};

describe('Profile & Cover Image Upload (expo-image-picker + ts-mobile-bridge)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    HttpClient.setAuthToken('jwt-test-token-123');
  });

  afterEach(() => {
    HttpClient.setAuthToken(null);
  });

  it('picks and validates an avatar image from gallery and enforces the 5 MB limit', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      granted: true,
      status: 'granted',
    });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/photo.png',
          mimeType: 'image/png',
          fileName: 'avatar.png',
          fileSize: 420_000,
        },
      ],
    });

    const picked = await pickProfileImage('avatar', 'library');
    expect(picked).toEqual({
      status: 'picked',
      file: {
        uri: 'file:///cache/photo.png',
        name: 'avatar.png',
        mimeType: 'image/png',
      },
    });
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        allowsEditing: true,
        aspect: [1, 1],
      })
    );

    // Oversized (> 5 MB) file is rejected before upload
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      granted: true,
      status: 'granted',
    });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/huge.jpg',
          mimeType: 'image/jpeg',
          fileSize: 6 * 1024 * 1024,
        },
      ],
    });
    const tooLarge = await pickProfileImage('cover', 'library');
    expect(tooLarge).toEqual({ status: 'file_too_large' });
  });

  it('returns permission_denied when camera permission is rejected', async () => {
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      granted: false,
      status: 'denied',
    });
    const res = await pickProfileImage('avatar', 'camera');
    expect(res).toEqual({ status: 'permission_denied', source: 'camera' });
  });

  it('uploads multipart FormData to /thrivingskill/v1/profile/media without JSON Content-Type header', async () => {
    const uploadResponseBody = {
      status: 'ok',
      type: 'cover',
      attachment_id: 9876,
      url: 'https://thrivingskill.com/wp-content/uploads/2026/12/ts-user-42-cover.jpg',
      cover_url: 'https://thrivingskill.com/wp-content/uploads/2026/12/ts-user-42-cover.jpg',
    };
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: {
        get: (name: string) => (name.toLowerCase() === 'content-type' ? 'application/json' : null),
      },
      json: async () => uploadResponseBody,
      text: async () => JSON.stringify(uploadResponseBody),
    });

    const result = await UserService.uploadProfileMedia('cover', {
      uri: 'file:///cache/cover.jpg',
      name: 'cover.jpg',
      mimeType: 'image/jpeg',
    });

    expect(result).toEqual({
      type: 'cover',
      attachmentId: 9876,
      url: 'https://thrivingskill.com/wp-content/uploads/2026/12/ts-user-42-cover.jpg',
      avatarUrl: undefined,
      coverUrl: 'https://thrivingskill.com/wp-content/uploads/2026/12/ts-user-42-cover.jpg',
    });

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(String(calledUrl)).toContain('/thrivingskill/v1/profile/media');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.headers.Authorization).toBe('Bearer jwt-test-token-123');
    expect(init.headers['Content-Type']).toBeUndefined();
  });

  it('prioritizes tsmb_avatar_url and tsmb_cover_url in UserService.getCurrentUser()', async () => {
    const mePayload = {
      id: 42,
      slug: 'sajid',
      name: 'Sajid',
      email: 'sajid@example.com',
      roles: ['subscriber'],
      tsmb_avatar_url: 'https://thrivingskill.com/wp-content/uploads/custom-avatar.jpg',
      tsmb_cover_url: 'https://thrivingskill.com/wp-content/uploads/custom-cover.jpg',
      avatar_urls: { '96': 'https://secure.gravatar.com/avatar/fallback' },
    };
    (globalThis.fetch as jest.Mock).mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/wp/v2/users/me')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => mePayload,
          text: async () => JSON.stringify(mePayload),
        };
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({}),
        text: async () => JSON.stringify({}),
      };
    });

    const profile = await UserService.getCurrentUser();
    expect(profile?.avatar).toBe('https://thrivingskill.com/wp-content/uploads/custom-avatar.jpg');
    expect(profile?.cover_photo).toBe(
      'https://thrivingskill.com/wp-content/uploads/custom-cover.jpg'
    );
  });

  it('wires tap-to-change avatar and cover controls in FullProfileModal', async () => {
    const onChangeProfileMedia = jest.fn();
    await render(
      <FullProfileModal
        visible={true}
        onClose={jest.fn()}
        onEditProfile={jest.fn()}
        user={{
          id: 42,
          username: 'sajid',
          email: 'sajid@example.com',
          displayName: 'Sajid',
          roles: ['subscriber'],
        }}
        isAuthenticated={true}
        isAdmin={false}
        colors={mockColors}
        isDark={false}
        isBangla={false}
        onChangeProfileMedia={onChangeProfileMedia}
      />
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Change profile photo' }));
    expect(onChangeProfileMedia).toHaveBeenCalledWith('avatar');

    await fireEvent.press(screen.getByRole('button', { name: 'Change cover photo' }));
    expect(onChangeProfileMedia).toHaveBeenCalledWith('cover');
  });

  it('wires gallery and camera upload buttons in ProfileSettingsModal Avatar and Cover tabs', async () => {
    const onUploadProfileMedia = jest.fn();
    await render(
      <ProfileSettingsModal
        visible={true}
        onClose={jest.fn()}
        user={{
          id: 42,
          username: 'sajid',
          email: 'sajid@example.com',
          displayName: 'Sajid',
          roles: ['subscriber'],
        }}
        colors={mockColors}
        isDark={false}
        isBangla={false}
        firstName="Sajid"
        setFirstName={jest.fn()}
        lastName="Islam"
        setLastName={jest.fn()}
        displayName="Sajid Islam"
        setDisplayName={jest.fn()}
        userEmail="sajid@example.com"
        bioInfo=""
        setBioInfo={jest.fn()}
        phoneNumber=""
        setPhoneNumber={jest.fn()}
        city=""
        setCity={jest.fn()}
        avatarUrl=""
        setAvatarUrl={jest.fn()}
        coverPhotoUrl=""
        setCoverPhotoUrl={jest.fn()}
        socialFacebook=""
        setSocialFacebook={jest.fn()}
        socialTwitter=""
        setSocialTwitter={jest.fn()}
        socialYoutube=""
        setSocialYoutube={jest.fn()}
        socialLinkedin=""
        setSocialLinkedin={jest.fn()}
        handleSaveProfile={jest.fn()}
        isSavingProfile={false}
        onUploadProfileMedia={onUploadProfileMedia}
        currentPass=""
        setCurrentPass={jest.fn()}
        newPass=""
        setNewPass={jest.fn()}
        confirmPass=""
        setConfirmPass={jest.fn()}
        showCurrentPass={false}
        setShowCurrentPass={jest.fn()}
        showNewPass={false}
        setShowNewPass={jest.fn()}
        showConfirmPass={false}
        setShowConfirmPass={jest.fn()}
        handleChangePassword={jest.fn()}
        isChangingPass={false}
        privacyPublic={true}
        setPrivacyPublic={jest.fn()}
        privacyCourses={true}
        setPrivacyCourses={jest.fn()}
        privacyCertificates={true}
        setPrivacyCertificates={jest.fn()}
      />
    );

    await fireEvent.press(screen.getByText('Avatar'));
    await fireEvent.press(screen.getByRole('button', { name: 'Upload avatar from gallery' }));
    expect(onUploadProfileMedia).toHaveBeenCalledWith('avatar', 'library');
    await fireEvent.press(screen.getByRole('button', { name: 'Take avatar photo with camera' }));
    expect(onUploadProfileMedia).toHaveBeenCalledWith('avatar', 'camera');

    await fireEvent.press(screen.getByText('Cover Image'));
    await fireEvent.press(screen.getByRole('button', { name: 'Upload cover photo from gallery' }));
    expect(onUploadProfileMedia).toHaveBeenCalledWith('cover', 'library');
    await fireEvent.press(screen.getByRole('button', { name: 'Take cover photo with camera' }));
    expect(onUploadProfileMedia).toHaveBeenCalledWith('cover', 'camera');
  });
});
