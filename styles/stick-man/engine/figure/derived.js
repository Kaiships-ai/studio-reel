// What a Look implies beyond its parts' own params: the makeStick spec it builds from.
export const stickSpec = (look, hair) => ({ ...(look.name !== undefined && { name: look.name }), ...look.body, hair });
