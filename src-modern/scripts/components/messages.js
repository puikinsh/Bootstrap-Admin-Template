import sampleMessages from '../data/messages.js';
import { details, load, save, t } from '../utils/actions.js';
import Alpine from 'alpinejs';
import Swal from 'sweetalert2';
import { createSearchComponent } from '../utils/search-component.js';
import { SIMULATE_PRESENCE_MS, SIMULATE_INBOUND_MS } from '../utils/constants.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('messagesComponent', () => ({
    // UI State
    sidebarVisible: false,
    searchQuery: '',
    selectedConversation: null,
    highlightedId: null,
    newMessage: '',
    showEmojiPicker: false,
    isTyping: false,

    // Data
    conversations: [],
    filteredConversations: [],
    currentMessages: [],
    emojis: ['😀', '😃', '😄', '😁', '😊', '😍', '🥰', '😘', '👍', '👏', '🎉', '❤️', '🔥', '💯', '😂', '🤔'],

    _intervals: new Set(),

    init() {
      this.conversations = sampleMessages();
      this.conversations = load('messages',this.conversations);
      this.$watch('conversations',value => save('messages',value));
      this.filterConversations();

      const query = new URLSearchParams(location.search);
      const thread = this.conversations.find(row => String(row.id) === query.get('thread'));
      const message = thread?.messages.find(row => String(row.id) === query.get('message'));
      if (thread) {
        this.selectConversation(thread, message?.id || null);
      } else if (window.innerWidth >= 992 && this.conversations.length > 0) {
        this.selectConversation(this.conversations[0]);
      }

      // Simulate typing indicator occasionally
      this.simulateActivity();

      window.addEventListener('pagehide', () => this.destroy(), { once: true });
    },

    destroy() {
      this._intervals.forEach(id => clearInterval(id));
      this._intervals.clear();
    },

    filterConversations() {
      if (!this.searchQuery.trim()) {
        this.filteredConversations = this.conversations.filter(conv => !conv.archived);
      } else {
        const query = this.searchQuery.toLowerCase();
        this.filteredConversations = this.conversations.filter(conv =>
          conv.name.toLowerCase().includes(query) ||
          conv.lastMessage.toLowerCase().includes(query) ||
          conv.type.toLowerCase().includes(query)
        );
      }
    },

    messageSource(message) {
      return JSON.stringify({
        kind: 'chat',
        threadId: String(this.selectedConversation.id),
        messageId: String(message.id),
        title: message.text,
        highlight: this.highlightedId === message.id,
      });
    },

    selectConversation(conversation, messageId = null) {
      this.highlightedId = messageId;
      this.selectedConversation = conversation;
      this.newMessage = conversation.draft || '';
      this.currentMessages = [...conversation.messages];
      
      // Mark as read
      conversation.unread = 0;
      
      // Hide sidebar on mobile after selection
      if (window.innerWidth < 992) {
        this.sidebarVisible = false;
      }

      if (!messageId) this.$nextTick(() => this.scrollToBottom());
    },

    sendMessage() {
      if (!this.newMessage.trim() || !this.selectedConversation) return;

      const message = {
        id: Date.now(),
        text: this.newMessage.trim(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sent: true
      };

      // Add to current messages
      this.currentMessages.push(message);
      
      // Update conversation's last message
      this.selectedConversation.lastMessage = this.newMessage.trim();
      this.selectedConversation.lastMessageTime = 'now';
      
      // Update the conversation in the list
      const convIndex = this.conversations.findIndex(c => c.id === this.selectedConversation.id);
      if (convIndex !== -1) {
        this.conversations[convIndex].messages.push(message);
        this.conversations[convIndex].lastMessage = this.newMessage.trim();
        this.conversations[convIndex].lastMessageTime = 'now';
      }

      this.selectedConversation.draft = '';
      // Clear input
      this.newMessage = '';

      // Scroll to bottom
      this.$nextTick(() => {
        this.scrollToBottom();
      });

      // Simulate response after a delay
      this.simulateResponse();
    },

    simulateResponse() {
      if (!this.selectedConversation) return;

      // Show typing indicator
      const recipient = this.selectedConversation;
      this.isTyping = true;

      setTimeout(() => {
        this.isTyping = false;
        if (recipient.id !== this.selectedConversation?.id || recipient.muted) return;
        
        const responses = [
          "Thanks for your message!",
          "I'll look into that right away.",
          "Let me check that for you.",
          "That sounds good to me.",
          "I understand your concern.",
          "I'll get back to you shortly."
        ];

        const response = {
          id: Date.now(),
          text: responses[Math.floor(Math.random() * responses.length)],
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          sent: false
        };

        this.currentMessages.push(response);
        this.selectedConversation.lastMessage = response.text;
        this.selectedConversation.lastMessageTime = 'now';

        // Update conversation in list
        const convIndex = this.conversations.findIndex(c => c.id === this.selectedConversation.id);
        if (convIndex !== -1) {
          this.conversations[convIndex].messages.push(response);
          this.conversations[convIndex].lastMessage = response.text;
          this.conversations[convIndex].lastMessageTime = 'now';
        }

        this.$nextTick(() => {
          this.scrollToBottom();
        });
      }, 1500 + Math.random() * 1000);
    },

    scrollToBottom() {
      const messagesContainer = document.getElementById('chatMessages');
      if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
    },

    handleTyping(value) {
      if (!this.selectedConversation) return;
      this.selectedConversation.draft = value;
      const url = new URL(location.href);
      const thread = String(this.selectedConversation.id);
      // A draft in the same thread keeps the link to the original message.
      if (url.searchParams.get('thread') !== thread) {
        url.searchParams.set('thread', thread);
        url.searchParams.delete('message');
        history.replaceState(history.state, '', url);
      }
    },

    autoResize(event) {
      const textarea = event.target;
      textarea.style.height = 'auto';
      const newHeight = Math.min(textarea.scrollHeight, 120);
      textarea.style.height = newHeight + 'px';
    },

    toggleSidebar() {
      this.sidebarVisible = !this.sidebarVisible;
    },

    toggleEmojiPicker() {
      this.showEmojiPicker = !this.showEmojiPicker;
    },

    addEmoji(emoji) {
      this.newMessage += emoji;
      this.handleTyping(this.newMessage);
      this.showEmojiPicker = false;
    },

    toggleAttachment() {
      const picker = document.createElement('input');
      picker.type='file';
      picker.accept='.txt,.md,.csv';
      picker.onchange = async () => {
        const file = picker.files[0];
        if (!file) return;
        if (file.size>16000) return details(file.name,['Text files up to 16 KB']);
        this.newMessage += '\n'+file.name+'\n'+await file.text();
        this.handleTyping(this.newMessage);
      };
      picker.click();
    },

    markAllRead() {
      this.conversations.forEach(conv => {
        conv.unread = 0;
      });
      this.showNotification('All conversations marked as read', 'success');
    },

    async newConversation() {
      const result = await Swal.fire({
        titleText:t('New message','Nuevo mensaje','رسالة جديدة'),input:'text',
        inputPlaceholder:t('Name','Nombre','الاسم'),showCancelButton:true,
        text:t('Demo on this device only.','Solo en este dispositivo.','تجربة محلية فقط.')
      });
      const name = result.value?.trim();
      if (!name) return;
      let contact = this.conversations.find(conv=>conv.name.toLowerCase()===name.toLowerCase());
      if (!contact) {
        this.conversations.unshift({id:Date.now(),name,type:'direct',online:false,lastSeen:'—',unread:0,
          avatar:'./assets/images/avatar-placeholder.svg',messages:[],lastMessage:'',lastMessageTime:''});
        contact = this.conversations[0];
      }
      contact.archived=false;
      this.searchQuery='';
      this.filterConversations();
      this.selectConversation(contact);
    },

    async call(type) {
      const recipient = this.selectedConversation;
      const start = Date.now();
      await Swal.fire({titleText:recipient.name,text:type+' · Demo',confirmButtonText:t('End call','Finalizar','إنهاء')});
      if (this.selectedConversation?.id!==recipient.id) return;
      const draft = this.newMessage;
      this.newMessage = type+' · Demo · '+Math.ceil((Date.now()-start)/1000)+'s';
      this.sendMessage();
      this.newMessage=draft;
    },

    videoCall() {this.call(t('Video call','Videollamada','مكالمة فيديو'));},
    voiceCall() {this.call(t('Voice call','Llamada','مكالمة صوتية'));},

    muteConversation() {
      this.selectedConversation.muted = !this.selectedConversation.muted;
      this.showNotification(this.selectedConversation.muted?'Muted':'Unmuted','info');
    },

    archiveConversation() {
      this.selectedConversation.archived = !this.selectedConversation.archived;
      this.filterConversations();
      this.selectedConversation=null;
      this.currentMessages=[];
      this.sidebarVisible=true;
      this.showNotification(t('Search to find archived messages','Busca mensajes archivados','ابحث عن الرسائل المؤرشفة'),'info');
    },

    deleteConversation() {
      if (this.selectedConversation && confirm(`Delete conversation with ${this.selectedConversation.name}?`)) {
        this.conversations = this.conversations.filter(c => c.id !== this.selectedConversation.id);
        this.filterConversations();
        this.selectedConversation = null;
        this.currentMessages = [];
        this.showNotification('Conversation deleted', 'success');
      }
    },

    simulateActivity() {
      // Randomly show online/offline status changes
      this._intervals.add(setInterval(() => {
        const randomConv = this.conversations[Math.floor(Math.random() * this.conversations.length)];
        if (randomConv && Math.random() > 0.7) {
          randomConv.online = !randomConv.online;
        }
      }, SIMULATE_PRESENCE_MS));

      // Occasionally add new messages from others
      this._intervals.add(setInterval(() => {
        if (this.conversations.length && Math.random() > 0.8) {
          const randomConv = this.conversations[Math.floor(Math.random() * this.conversations.length)];
          if (randomConv.muted || randomConv.archived) return;
          const newMessages = [
            'Hey, are you available?',
            'I have a quick question',
            'Thanks for your help earlier!',
            'Can we schedule a meeting?',
            'Just wanted to follow up',
          ];

          randomConv.unread += 1;
          randomConv.lastMessage = newMessages[Math.floor(Math.random() * newMessages.length)];
          randomConv.lastMessageTime = 'now';
        }
      }, SIMULATE_INBOUND_MS));
    },

    showNotification(message, type = 'info') {
      if (typeof Swal !== 'undefined') {
        Swal.fire({
          title: message,
          icon: type === 'success' ? 'success' : type === 'error' ? 'error' : 'info',
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 3000
        });
      } else {
        alert(message);
      }
    }
  }));

  // Search component for header
  Alpine.data('searchComponent', createSearchComponent({ getResults: () => [] }));

  // Theme switch component
  Alpine.data('themeSwitch', () => ({
    currentTheme: 'light',

    init() {
      this.currentTheme = localStorage.getItem('theme') || 'light';
      document.documentElement.setAttribute('data-bs-theme', this.currentTheme);
    },

    toggle() {
      this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-bs-theme', this.currentTheme);
      localStorage.setItem('theme', this.currentTheme);
    }
  }));
});