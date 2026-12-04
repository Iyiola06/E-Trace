/** Nigeria's 36 states and the FCT with INEC-style two-digit codes (alphabetical order) and capitals. */
export const NIGERIAN_STATES: Array<{ name: string; code: string; capital: string }> = [
  ['Abia', 'Umuahia'], ['Adamawa', 'Yola'], ['Akwa Ibom', 'Uyo'], ['Anambra', 'Awka'],
  ['Bauchi', 'Bauchi'], ['Bayelsa', 'Yenagoa'], ['Benue', 'Makurdi'], ['Borno', 'Maiduguri'],
  ['Cross River', 'Calabar'], ['Delta', 'Asaba'], ['Ebonyi', 'Abakaliki'], ['Edo', 'Benin City'],
  ['Ekiti', 'Ado-Ekiti'], ['Enugu', 'Enugu'], ['Gombe', 'Gombe'], ['Imo', 'Owerri'],
  ['Jigawa', 'Dutse'], ['Kaduna', 'Kaduna'], ['Kano', 'Kano'], ['Katsina', 'Katsina'],
  ['Kebbi', 'Birnin Kebbi'], ['Kogi', 'Lokoja'], ['Kwara', 'Ilorin'], ['Lagos', 'Ikeja'],
  ['Nasarawa', 'Lafia'], ['Niger', 'Minna'], ['Ogun', 'Abeokuta'], ['Ondo', 'Akure'],
  ['Osun', 'Osogbo'], ['Oyo', 'Ibadan'], ['Plateau', 'Jos'], ['Rivers', 'Port Harcourt'],
  ['Sokoto', 'Sokoto'], ['Taraba', 'Jalingo'], ['Yobe', 'Damaturu'], ['Zamfara', 'Gusau'],
  ['Federal Capital Territory', 'Abuja'],
].map(([name, capital], i) => ({ name, capital, code: String(i + 1).padStart(2, '0') }));
