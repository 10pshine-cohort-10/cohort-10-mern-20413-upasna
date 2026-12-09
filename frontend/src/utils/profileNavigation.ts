export interface ProfileNavigationState {
    profileUpdated: true;
}

export function isProfileUpdatedState(state: unknown): state is ProfileNavigationState {
    return typeof state === 'object' && state !== null &&
        'profileUpdated' in state && state.profileUpdated === true;
}
