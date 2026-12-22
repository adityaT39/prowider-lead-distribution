/** A new number for every call, so runs never collide with earlier data. */
export const randomMobileNumber = () =>
  `9${Math.floor(Math.random() * 1e9)
    .toString()
    .padStart(9, '0')}`;
