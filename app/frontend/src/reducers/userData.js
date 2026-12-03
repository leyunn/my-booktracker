const userDataReducer = (state = {}, action) => {
    switch (action.type) {
        case "LOGIN":
            return action.payload.userdata;
        case "REFRESH":
            return { ...state, token: action.payload.token };
        case "RENAME":
            return { ...state, name: action.payload.name };
        case "LOGOUT":
            return {};
        default:
            return state;
    }
}

export default userDataReducer;
