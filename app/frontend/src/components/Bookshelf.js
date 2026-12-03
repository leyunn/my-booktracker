import React from 'react';
import {ListItem, ListItemButton, ListItemIcon, ListItemText, Divider,ListSubheader, List} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import FavoriteIcon from '@mui/icons-material/Favorite';
import {useSelector, useDispatch} from 'react-redux';
import { useNavigate } from "react-router-dom";
import {setTab, setcurrentshelf} from '../actions';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';

export default function Bookshelf() {
  const navigate = useNavigate();
  const dispatch = useDispatch()
  const bookshelves = useSelector(state => state.bookshelves);
  const handleClick = pos =>{
      dispatch(setcurrentshelf({shelf: bookshelves[pos], pos}))
      navigate("/MyBooks");
      dispatch(setTab(2));
  }

  return (
    <div style={{width:"250px"}}>
      <List component="nav" subheader={
        <ListSubheader component="div" style={{textAlign:"left"}}>
          My Books
        </ListSubheader>
      }>
        <ListItem key={-1} button onClick={()=>handleClick(0)} >
          <ListItemIcon>
            <FavoriteIcon color="primary" />
          </ListItemIcon>
          <ListItemText primary="Favorites" />
        </ListItem >
        <ListItem key={-2} button onClick={()=>handleClick(3)} >
          <ListItemIcon>
            <CheckIcon color="primary"  />
          </ListItemIcon>
          <ListItemText primary="Have Read" />
        </ListItem>
      <Divider key={-3} />
          {bookshelves.map((n,i) => {
              if(n.id>9 && i < 7){
                  return(
                    <ListItemButton key={i} onClick={()=>handleClick(i)} >
                      <ListItemIcon><BookmarkBorderIcon color="primary" /></ListItemIcon>
                      <ListItemText primary={n.title} />
                    </ListItemButton>
                  )
              }else return <div key={i}></div>
          })}
        </List>
            
        
    </div>
  );
}
