import { createTheme } from '@mui/material/styles';

export default createTheme({
    palette: {
        primary: { // works
          main: '#37474F',
          contrastText: '#FFFFFF',
        },
        secondary: { // works
          main: '#FFFFFF',
          contrastText: '#000000',
        },
        //dark blue: rgb(24, 98, 163) 
        //green: rgb(75, 134, 99)
        //red: 'rgb(156, 50, 50)'
    },
    // MUI v5+ defaults to outlined fields; the layout was designed around v4's underlined ones.
    components: {
        MuiTextField: { defaultProps: { variant: 'standard' } },
        MuiSelect: { defaultProps: { variant: 'standard' } },
        MuiFormControl: { defaultProps: { variant: 'standard' } },
        MuiLink: { defaultProps: { underline: 'hover' } },
        MuiTab: { styleOverrides: { root: ({ theme }) => ({ [theme.breakpoints.up('md')]: { minWidth: 160 } }) } },
    },
});