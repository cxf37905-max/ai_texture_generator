// 只保存作者原图的公开地址，用户选择后才读取图片。
export const materialOriginRecords: Record<
  string,
  {
    color: string;
    normal: string;
    height: string;
    thumbnail?: string;
    roughness?: string;
    metalness?: string;
    roughnessEncoding?: 'smoothness';
  }
> = {
  FantasyCastleStone: {
    color:
      'https://drive.google.com/uc?export=view&id=1N1uYgyXD-gMbPQAuChQHdv7QqnpY8Qju',
    normal:
      'https://drive.google.com/uc?export=view&id=1ZDAZozxC_llN1nuxiYhFPXBrKQC8s-qu',
    height:
      'https://drive.google.com/uc?export=view&id=1GZU99e4X7vSsQ4VETZ_zuV88Dxpxs5aQ',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1NkAaFBNFTwPMTWDvIFWbdSGirlRtUjbP',
    roughness:
      'https://drive.google.com/uc?export=view&id=1yiUzB2pDOOnEEGw6GeZ_oTRj5ZvKZhNB',
  },
  FantasyDungeonWall: {
    color:
      'https://drive.google.com/uc?export=view&id=1QDNfC4uLg5C6jR2aDyIW0-12qT6Dxs2B',
    normal:
      'https://drive.google.com/uc?export=view&id=1rpYU6G__DJAhBuLdHDVYT9kAq3m1hEXI',
    height:
      'https://drive.google.com/uc?export=view&id=1nCPIRg_oZIKvvuXo3b_CW0w9AqkNNcIF',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1ahW8LGJD4v0U3Yoj0ud9r5nmNMitMX8s',
    roughness:
      'https://drive.google.com/uc?export=view&id=1zVQwbMnosiFMW2WBvcOcJyai4gn5JeTn',
  },
  FantasyCarvedFloor: {
    color:
      'https://drive.google.com/uc?export=view&id=1PIvBvnhFdbuls13WvGdlif08eqhZYIXd',
    normal:
      'https://drive.google.com/uc?export=view&id=1Gmy7cZEvHU6iUpAY4QliIyzR4QZjz0pH',
    height:
      'https://drive.google.com/uc?export=view&id=13A3_evUlA7IfUHfcEQ5a-hGcL46v25hk',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1ZPK_kQB22o0Y4SihrtgZzBi8wprqkLFy',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Cqu3svKTw3BrEARgSZj3pw2zhxH3SXp0',
  },
  FantasyWoodPlanks: {
    color:
      'https://drive.google.com/uc?export=view&id=1UXS0uflF9h3RQsx89VTjs5GjBuIziGb6',
    normal:
      'https://drive.google.com/uc?export=view&id=1qgQCDz1CZifW_PPzI8qEvBlgUmZDQm-h',
    height:
      'https://drive.google.com/uc?export=view&id=1ONpbF1W8eTz5JQJE0bqV-VHLQsCMqrxd',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1Bzi5NcSbpOGbpTpq4iY4olYT0aFF8Ci5',
    roughness:
      'https://drive.google.com/uc?export=view&id=1xOtpgOeTuW3DrWdpQlVFxm6SWtV6Yhka',
    metalness:
      'https://drive.google.com/uc?export=view&id=1vhlYgTlboiOYSAvn2irQhnYqNRGhsE5P',
  },
  FantasyTimber: {
    color:
      'https://drive.google.com/uc?export=view&id=1ye85e97DDseOlS06OIRUIs7Q7Pywnytj',
    normal:
      'https://drive.google.com/uc?export=view&id=1UcVCrWkpSVj-GcER2imYfO0zeIhhQb-p',
    height:
      'https://drive.google.com/uc?export=view&id=1a4kvmy6V-ZDZUVjWMrRQ98yXswm8w_JH',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1F7F6eu6HtAN04NOpLZWuLUxLFx49PRza',
    roughness:
      'https://drive.google.com/uc?export=view&id=1uxGy1pFi1W-rqatt3UbZW4KabmZwjFC-',
  },
  FantasyRoof: {
    color:
      'https://drive.google.com/uc?export=view&id=1kBILS-IGnpmBrrcQOvA7axHSJoHRjtU1',
    normal:
      'https://drive.google.com/uc?export=view&id=1KhHybF5tARwzKXlcZyR-L0AQxICVIXqs',
    height:
      'https://drive.google.com/uc?export=view&id=1oGi896sbsdoscCarZ1R3PeZ4aiK_gKMJ',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1MaoLij3idvzM97Coe6Nos6dPCgCFZxSX',
    roughness:
      'https://drive.google.com/uc?export=view&id=1h_ohmgwZbvdw6xL5jHFzO6aeluj3QzTe',
  },
  FantasyThatch: {
    color:
      'https://drive.google.com/uc?export=view&id=1YdKptDOSlHtTCvCN4N6nmzN-GoHPPq5p',
    normal:
      'https://drive.google.com/uc?export=view&id=1LGp7_BABe-vctfc7XBxHb3eFVRf6Tl5e',
    height:
      'https://drive.google.com/uc?export=view&id=18j6_SGwYcGWCvGMbs5eNEin74ZRgqPjU',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1KWcLgYPUdrrhLepcFgnbJfiBRYz0ej0E',
    roughness:
      'https://drive.google.com/uc?export=view&id=1DL3Q8jOmB42mL8WChL25fpi8dyyf2Z5W',
  },
  FantasyGrass: {
    color:
      'https://drive.google.com/uc?export=view&id=1Q1OtxVXiJd9-yVoiIf5HaojS0Llp3uSw',
    normal:
      'https://drive.google.com/uc?export=view&id=1yaOTIjwW6GgG8h8e9bHxDI_7slw71mgg',
    height:
      'https://drive.google.com/uc?export=view&id=1SGyxce93fihYcGRJN5FztcOVB5M9c_fY',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1m9zkZDjkJakoAZQZM3D7RzUKhBtdgDbO',
    roughness:
      'https://drive.google.com/uc?export=view&id=1BZFclhxOt54jYOFYzXPgY48jYM7HNGlN',
  },
  FantasyCliff: {
    color:
      'https://drive.google.com/uc?export=view&id=1my0B-3yEMnUaeXO5fiifUmLkVg_CICF7',
    normal:
      'https://drive.google.com/uc?export=view&id=1LJnjVjGUq4Hp3vD6awXrBf7y5UfjLl87',
    height:
      'https://drive.google.com/uc?export=view&id=12NBuEOvwWj3y8FHDSjhWxhd_EDe-yKdi',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1sCAwNtMntBhqsLTZ3Xp02ORsdR6pdQ6o',
    roughness:
      'https://drive.google.com/uc?export=view&id=1aXQxGmV1_AQw8B7HedLCirDEK0YFFHHb',
  },
  FantasyLeather: {
    color:
      'https://drive.google.com/uc?export=view&id=11oxdQyrUoBoFi7955fNSVUni_M4S0n0F',
    normal:
      'https://drive.google.com/uc?export=view&id=1N2ULt3ueo6PifaEllbc5QYiWWLk7LTsP',
    height:
      'https://drive.google.com/uc?export=view&id=1aIYmcOsWAAlPkgjwuplLKf3uG7Tu2cCX',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1MfO1oDbpgm5_pfCJm5Ub5QeTwr8eZIa1',
    roughness:
      'https://drive.google.com/uc?export=view&id=1O1JYFnHbZhX-E_AjdE6Wx7RQihWcpVzi',
  },
  FantasyDragonScales: {
    color:
      'https://drive.google.com/uc?export=view&id=1ziaR2lOYNsvZIQUAocr3mJU1_uVjSk8T',
    normal:
      'https://drive.google.com/uc?export=view&id=18ajMyUIK_HYYiB2oyCoWNqlNi__J6J8g',
    height:
      'https://drive.google.com/uc?export=view&id=131R1_S3iRapr0PBgFPvvekq4l1IiBwVM',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1dFVJMKofAl1f7egcQ0gewI8vF5vIyklk',
    roughness:
      'https://drive.google.com/uc?export=view&id=1BNt9k72rRyFz2hf0_MpztyXyQsb0H7Fu',
  },
  FantasyFur: {
    color:
      'https://drive.google.com/uc?export=view&id=19nqxKNZgQRBqdwYAzAokn6II1AV7CAJM',
    normal:
      'https://drive.google.com/uc?export=view&id=1EOjot3LZtyxxTor1I4LhsnleUn5lVWp4',
    height:
      'https://drive.google.com/uc?export=view&id=1ZbMh9y0Pnd3mv8i3hAvHFYI1ok-DObqI',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1bwTwCoKZDzQVK283hlXVSHZk5w9sRcuk',
    roughness:
      'https://drive.google.com/uc?export=view&id=1F_px-RG8ZtRdSgp_8RBNSxYHthOBP9Ap',
  },
  FantasyFeathers: {
    color:
      'https://drive.google.com/uc?export=view&id=1_gtFSmOD_TkfH5Hul0Id4PmHHXHHsXGT',
    normal:
      'https://drive.google.com/uc?export=view&id=1vUzb6zeIM8hXDHRmf6OiEntptwiLaV2Q',
    height:
      'https://drive.google.com/uc?export=view&id=1wZsnNdq_msmWBPzn4dAOQyvYav0txFZg',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=10H9AC5TgHPtefMfdgwASGXA4TsQjW6LB',
    roughness:
      'https://drive.google.com/uc?export=view&id=1YAKi3In1oTHQmpYoNoQcsIkIzejgLcKp',
  },
  FantasyCrate: {
    color:
      'https://drive.google.com/uc?export=view&id=1En3N-WKntZcrMFm3HP1C6zEVEG7Iezjg',
    normal:
      'https://drive.google.com/uc?export=view&id=1HGrl-C34QZfNXYSNDE6_1_C5Pn6CnPWg',
    height:
      'https://drive.google.com/uc?export=view&id=1y70VTtcclk6H9N6DOI9C4NJB5jsCdcOS',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1JHq8_vmjzC0gr8Jgr9pckF4lBCZfJijF',
    roughness:
      'https://drive.google.com/uc?export=view&id=1q80bhA5IZshsPEokDoOR9IZWndc_jc0i',
    metalness:
      'https://drive.google.com/uc?export=view&id=1yRtm5tYLRlKGIPZTHQzKuiZjI99Hj8Gj',
  },
  FantasyCrystal: {
    color:
      'https://drive.google.com/uc?export=view&id=1wkqtt_hKLXmBH2g3nY3IMvtrHUNp4i3k',
    normal:
      'https://drive.google.com/uc?export=view&id=1qrpn25Vo8tjGibI0EGLen1Oo4n9ZwmuU',
    height:
      'https://drive.google.com/uc?export=view&id=14xGmAjJRO29Z79iZe-ZCGpXN8sdVjhc9',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1QUpTQmpbuX3CA4QazCBWDgT-dyHwtamv',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Gh866BI-aWjqGFMZrVbimhPGJKMoCiEq',
  },
  FantasyMetal: {
    color:
      'https://drive.google.com/uc?export=view&id=1KC7pLAkvs8CEHhsC1rNQ_3w0P2rn3m6V',
    normal:
      'https://drive.google.com/uc?export=view&id=1B5TgSuxYm9mlw0YqX4D12W7zQ9jbOawX',
    height:
      'https://drive.google.com/uc?export=view&id=1L32Irrrt4X1q88fbwgJmrUsRaKpkCMuu',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1vqUxJJ7zipT3Bc_d-upSbA6QyECzPYH2',
    roughness:
      'https://drive.google.com/uc?export=view&id=1QSQjMSQHhclGQBGLhmQTL123zk0JxoL7',
    metalness:
      'https://drive.google.com/uc?export=view&id=1NzCZILyziIr2nzZsHRNg6D5m3-EbIvxy',
  },
  SciFiArmorPanel: {
    color:
      'https://drive.google.com/uc?export=view&id=1ZMoH30d8ZgF6v9BN8MY6lpLpMYSlzBRu',
    normal:
      'https://drive.google.com/uc?export=view&id=1HaXQGZY9NH96a3mioPR712BCp2mQFIVY',
    height:
      'https://drive.google.com/uc?export=view&id=146yuz29vHQPVO-2UXqRR6XGGel6XF24q',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1ZxzhRQj2s5mUXPmsAlqUrVhi1StlvJzo',
    roughness:
      'https://drive.google.com/uc?export=view&id=1lMJF4cC26uddkW48wvQq3qlw2zf1aewX',
    metalness:
      'https://drive.google.com/uc?export=view&id=13ZxFYFs2IREY4oCw3EMbkkQPHgHOsX8C',
  },
  SciFiBulkhead: {
    color:
      'https://drive.google.com/uc?export=view&id=1UUzNNSl2SQCIYUUeSIYx8pK4hpDzoCMv',
    normal:
      'https://drive.google.com/uc?export=view&id=1yJqLR3nA1Oaj9MXXqgGFRqObpQI4FMvz',
    height:
      'https://drive.google.com/uc?export=view&id=1or6YKwj87EQIrWDSyg9U4DDbsO0V7Bhd',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1sxMPhg7olqhQeF_Zi7GusEh34tWRZE8r',
    roughness:
      'https://drive.google.com/uc?export=view&id=1B5BaniG3-x3Zqv2FgQlo7OsVIazMDUSQ',
    metalness:
      'https://drive.google.com/uc?export=view&id=1UzTo3JQLAQ_5vTe7ocXyB0NydYE7p0gg',
  },
  SciFiVent: {
    color:
      'https://drive.google.com/uc?export=view&id=1SDAg4ddCXoxD-khjpa4jPvpCf9wJGTFG',
    normal:
      'https://drive.google.com/uc?export=view&id=154Br9i3aE-VbWOpIxnSzJUmGnt-z6N_a',
    height:
      'https://drive.google.com/uc?export=view&id=1f6iRRHsDTHwUcl5-MamQwHs5X8pfjUdI',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1a2vpj5Sori2PQmmBUeqKgNDcDMB3bLzL',
    roughness:
      'https://drive.google.com/uc?export=view&id=1H3NGVvga4Kifo-RVotOpKNVxj085QPQG',
    metalness:
      'https://drive.google.com/uc?export=view&id=1BwWCTYqDXYU8tQpM4t3TrEwYyw9_bpAC',
  },
  FantasyWater: {
    color:
      'https://drive.google.com/uc?export=view&id=1EUal09ofb9D-mVU9YqQg3DfNIornGuqC',
    normal:
      'https://drive.google.com/uc?export=view&id=1p09UkF5PmxMSjf6VpH1mD_bJQhXxJYGT',
    height:
      'https://drive.google.com/uc?export=view&id=1NU-6znoef1n_glb7qewCdreE5eBlHsDZ',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1-JXOLU76WP_Ea-xBNxhyp5ow1QEBubjA',
    roughness:
      'https://drive.google.com/uc?export=view&id=1ms7dAQpLlUyyLvOQ4-45-xNt9nMOsoWx',
  },
  FantasyIce: {
    color:
      'https://drive.google.com/uc?export=view&id=1OrCqo0RcXNZHXazo-6dJYs2g5unRpDFe',
    normal:
      'https://drive.google.com/uc?export=view&id=1oxyOgf4emM9icG1gQILAQ8lz-VQUWxJa',
    height:
      'https://drive.google.com/uc?export=view&id=17pKF3EAWhLqT_V4O7ntnpKrEM4U-aPAY',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=17eNGHOAIZkR7Fp2HAxiqCPz6MRsPOqeV',
    roughness:
      'https://drive.google.com/uc?export=view&id=1AT8Lwuzuu2qY8kdvgTcUEf88ysmXY8Ba',
  },
  FantasySand: {
    color:
      'https://drive.google.com/uc?export=view&id=13SbJz_0l9GsnQ9XFosIIWP0A5hFzOYcI',
    normal:
      'https://drive.google.com/uc?export=view&id=1loG7MFZDHYNboCvUqkvUwtCQoFcHPVYk',
    height:
      'https://drive.google.com/uc?export=view&id=19oVh60j5xV8-UyWTY0fJkFEq0-NEw4FZ',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1TRK11rgNlZhZHnITQ0RMS81MJolUvU1F',
    roughness:
      'https://drive.google.com/uc?export=view&id=1L-ABqzpzALRyubnvvco7nAB-Y9k1JBJT',
  },
  FantasyLizardScales: {
    color:
      'https://drive.google.com/uc?export=view&id=1OMTgkl31rtd7Lt1dUijLB9GAk4SoBjq8',
    normal:
      'https://drive.google.com/uc?export=view&id=138yO3J7wfxRifZllYviuZuUhTJ3xTHDx',
    height:
      'https://drive.google.com/uc?export=view&id=1HMJ5ypuoHsRTdcFp_3Z6-EAbJJW2jMZ2',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1jwFA3_i13JC0LkRp9QPLpTemL2DyVel8',
    roughness:
      'https://drive.google.com/uc?export=view&id=1H_RFuEmhXzhf7a19_6kuK2_iwJ8R7pf2',
  },
  FantasyArmoredScales: {
    color:
      'https://drive.google.com/uc?export=view&id=1OAaUzc83QKJSW-sluXUY4YtXSJ3lZLcI',
    normal:
      'https://drive.google.com/uc?export=view&id=1OKk5w8fNepNxJGR643RAVmdBYlT7h7eP',
    height:
      'https://drive.google.com/uc?export=view&id=1BnzfXPvo9DU1irOBqCa5kF_LiXiDIURz',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1VMJ7FFcUO4I8e4C4uiagz293NQTtRrZe',
    roughness:
      'https://drive.google.com/uc?export=view&id=1FtO6Hh_ohBpYhqsC1eNMcCyrDgVPRFGv',
  },
  FantasyWildFur: {
    color:
      'https://drive.google.com/uc?export=view&id=1NO1DXk3DH-SKQa1kkKIYFcaKfdj8KdFF',
    normal:
      'https://drive.google.com/uc?export=view&id=1z1JDWu5vyOczMj7rtjEfixr7VhIhHqrk',
    height:
      'https://drive.google.com/uc?export=view&id=1CjuIhAXp7JsSZ390VVUA2N3haVsb9Qw7',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1b2_2E4h6JMJJX-d_rERhjyZpvXwbN11g',
    roughness:
      'https://drive.google.com/uc?export=view&id=16OW36crDcMmABfxzJkaVUv3VSrKnkhfV',
  },
  FantasyFeathersBrown: {
    color:
      'https://drive.google.com/uc?export=view&id=1MS4EuJyoft2gd2dgLdMmzoGhfV9CGoI1',
    normal:
      'https://drive.google.com/uc?export=view&id=1VqislEx0CQP4KletbjUx6rtLj9j9TMqi',
    height:
      'https://drive.google.com/uc?export=view&id=12r3efRTBzHFS2ANJDz9zeWY0U5pY3UXE',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1GnUpW80guBodOvfgSk1taD_v0vOc1xei',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Av4fCpbAleYg3GeHymj65tSxfgFzSb-S',
  },
  FantasyBark: {
    color:
      'https://drive.google.com/uc?export=view&id=1NmAPBzWJ3EeW-dcpjAvIxE4vo5BeRPuT',
    normal:
      'https://drive.google.com/uc?export=view&id=1EA4gawj5xaEyjqMDjpoo5Vcdl-h-qzi9',
    height:
      'https://drive.google.com/uc?export=view&id=1bXryy4476CKqJObxRR8xh4JTWZG7Vqtu',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1G_pTK4olKElkISbbg5xW38KL_5ptcTXG',
    roughness:
      'https://drive.google.com/uc?export=view&id=1t2vPOts7SoerOcgNHtMCcuIidV4lNjwR',
  },
  FantasyLeaves: {
    color:
      'https://drive.google.com/uc?export=view&id=1hVW2CGCsOxhHrUNJnPj_K4xOahmvxOj2',
    normal:
      'https://drive.google.com/uc?export=view&id=12B2lT2QNWlHpc-pkvkXTzjSD7bkMEFY9',
    height:
      'https://drive.google.com/uc?export=view&id=1Qg3S4u49Qco5Pjn2AZjgdWFgXYA6Ermw',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1F-jD5KqAkI058SqKom-Ni9lsuaXOTHtb',
    roughness:
      'https://drive.google.com/uc?export=view&id=1BPX1eY9w2kXvSV2fsClw_7x2s1mr1U88',
  },
  FantasyLava: {
    color:
      'https://drive.google.com/uc?export=view&id=1Xfz4RS0MmNfiBo2cRWDp5DOavHQPSyC3',
    normal:
      'https://drive.google.com/uc?export=view&id=1jOMyE_WbGKfEY6j2LZAQjfQ3tjZhGSRN',
    height:
      'https://drive.google.com/uc?export=view&id=1FeurTwpcQ8kbIX1TY7mLwXlN_DkvgSV5',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1b_6iNjsJ4vdasxUrgtwp5offUL9TkR6Z',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Focs8oWtnD50KSGXYQOtu7ME4gOlm14c',
  },
  FantasyMud: {
    color:
      'https://drive.google.com/uc?export=view&id=1AtAVc1ksae-yyFGMQHBhx7mnu103Z9bc',
    normal:
      'https://drive.google.com/uc?export=view&id=1Eloo0vCG_CVsQTzN__d5nyzMxGzh9fSi',
    height:
      'https://drive.google.com/uc?export=view&id=1qV4GFDB59EOfEXtCOVen7gmgavvhBs3h',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1t_fVMk1fqRpl1Q9-yJ1w_9lAJ52bXaSI',
    roughness:
      'https://drive.google.com/uc?export=view&id=18BlTXJDmBUKhnN3-DAePUf0No-S_L9oE',
  },
  FantasyCarvedWall: {
    color:
      'https://drive.google.com/uc?export=view&id=15vfHdbbPR_Solf6aw8NhYUJv8MAIWe5d',
    normal:
      'https://drive.google.com/uc?export=view&id=18zd7aOXXodKJTS8XwPHtMbMa89b-jwN0',
    height:
      'https://drive.google.com/uc?export=view&id=1AvC4gf7C4FioBJq2lIcoGQV4TgHeTC-Q',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1cj3oKvTv90QCVM34oAhqPvfdi4qMCAJw',
    roughness:
      'https://drive.google.com/uc?export=view&id=1KY5XCNzDWicY04Ogev0Fw0mhmD1xeOlm',
  },
  FantasyCobble: {
    color:
      'https://drive.google.com/uc?export=view&id=1z4FvVOPW_Ow_fpA-T3iM7BZwNJr2TLC7',
    normal:
      'https://drive.google.com/uc?export=view&id=1oU8hdzcM4tRenngSFvGhNmNuWVsBAIQX',
    height:
      'https://drive.google.com/uc?export=view&id=1AcaJtAnB-2Cb-qMcuXlviQg83clXSbby',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1zC6kZlEFw82lW3ziVRqcIxV6TOchmcLQ',
    roughness:
      'https://drive.google.com/uc?export=view&id=16HNLC5GryiUt6mDxv5X_Q7pb2g6rDcpz',
  },
  FantasyTerracotta: {
    color:
      'https://drive.google.com/uc?export=view&id=1QCS5V2_4kkBHi2JH9OFWkHWCQosgMkQw',
    normal:
      'https://drive.google.com/uc?export=view&id=1d8eR5pjYxRtqSN5rnsRvldMkDtf0Mqph',
    height:
      'https://drive.google.com/uc?export=view&id=1r0T4kqM9KOXMFr-Xh-zAafsjKlFSMVnw',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1Y4--cQb_HRxCLTtDoleyAmWgaUVawsA1',
    roughness:
      'https://drive.google.com/uc?export=view&id=11OFNVL625qfaaP_C-W_MHZOFtz3Eu7XO',
  },
  FantasyWoodFence: {
    color:
      'https://drive.google.com/uc?export=view&id=1AHRA1YxpCb1hGOGPVbpSwyjJIvhZKHQ4',
    normal:
      'https://drive.google.com/uc?export=view&id=1t6zy9fyI-XWD69yZjhc3hzY7M63vcF6I',
    height:
      'https://drive.google.com/uc?export=view&id=1LJiZdmpi9cVUgXc1wZ7c43oENRHzCymq',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1Hlt6j0syD8BuOTgC-fX4ABfXuFzwYHV2',
    roughness:
      'https://drive.google.com/uc?export=view&id=1NWs2xbSHoD_bKOTszh66XU4_d7oUf4g8',
  },
  FantasyMetalRoof: {
    color:
      'https://drive.google.com/uc?export=view&id=1jjHbBm9Vtkd3YEJS4534jfq659xBmRaZ',
    normal:
      'https://drive.google.com/uc?export=view&id=1tCqshQo7F39MjvKcmLhUh9kXAXH7xzUU',
    height:
      'https://drive.google.com/uc?export=view&id=1QebQVTOKg4JRl3DBrRuK3hpQfGMVsyZM',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1FNo0doMxM5iU5NZn35V9ml5p8ueLi09O',
    roughness:
      'https://drive.google.com/uc?export=view&id=1sdfnOAaywDTFM-ytR_IUAp6lddHR0b9o',
    metalness:
      'https://drive.google.com/uc?export=view&id=1zJvdR7shwyy5Nbds12oJurni-l_WdnYp',
  },
  SciFiPatternPanel: {
    color:
      'https://drive.google.com/uc?export=view&id=1ATxwk3kkQrIVzR_-P9LViqavzry5KUJU',
    normal:
      'https://drive.google.com/uc?export=view&id=1gvb_YMrbSjZKoFKUSybJUvARAbDnGCjz',
    height:
      'https://drive.google.com/uc?export=view&id=1IN2PUCuXeKAjnvH0uDZ6AEhVfDV29TCV',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1x-RsifXTkKsfSKfmu56e8P2QrtC1wDV1',
    roughness:
      'https://drive.google.com/uc?export=view&id=1AisA4olCMkd-SKmzOR-V80pZirBQLDOc',
    metalness:
      'https://drive.google.com/uc?export=view&id=1OA-jXGqRKGMje-gn1ENCj3e5p36MZHpM',
  },
  PaintedStoneStairs001: {
    color:
      'https://drive.google.com/uc?export=view&id=1xJYB_NoShhx5ky64Q_1FHnO_P5I5Rbaw',
    normal:
      'https://drive.google.com/uc?export=view&id=1Qh4bzEW-Jql8R2ft-rZxrt-KIzblF_Nv',
    height:
      'https://drive.google.com/uc?export=view&id=1WeN9vlNNXj7Q5Xg4AXsPvXOwwLWjzJkA',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1kFBC8gcGMHOiYVEos83hfQW0QpCeH7jQ',
    roughness:
      'https://drive.google.com/uc?export=view&id=16VtNGPJxR9ul_8O_0IxFAQgKn2DQjDil',
  },
  PaintedStoneFloor011: {
    color:
      'https://drive.google.com/uc?export=view&id=1SqWKdUSZh58iB91mmcrF35h0gwo89222',
    normal:
      'https://drive.google.com/uc?export=view&id=1E6_tTdKVT0j_XSb6AwRuW-lR4FjAQVut',
    height:
      'https://drive.google.com/uc?export=view&id=1LvcBvUsGo5iG4RIWGHhO4bKU6qVzHhTj',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1Az3ED9ugekk5wL_TY3-Yp6fbeYebDIl_',
    roughness:
      'https://drive.google.com/uc?export=view&id=1F5QrR_6W0EjX6uw0ZXmDjUbq4JcORRtO',
  },
  PaintedStoneWall003: {
    color:
      'https://drive.google.com/uc?export=view&id=1yBdDF_tD-eVE_5Et6cHVnriOMDFwM8Dw',
    normal:
      'https://drive.google.com/uc?export=view&id=1I1giVA1BrYEAnEeENYEruxTmOkdAb-7x',
    height:
      'https://drive.google.com/uc?export=view&id=1EAanQXBGh1brRg1AciugFp9QVwBXnEYC',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1r1Mu4RbHeDKgSE5WV5yFMd_gt7wlrTKn',
    roughness:
      'https://drive.google.com/uc?export=view&id=1yA5a0zNV0AKr1CtUbSq3JGvmJa9FWDxJ',
  },
  PaintedStoneFloor001b: {
    color:
      'https://drive.google.com/uc?export=view&id=1o3jKLfRE65ge1IVgxUSrjYnLNry7qRkJ',
    normal:
      'https://drive.google.com/uc?export=view&id=1avYc51yDJNmHkQAwCBKIWW5rh-w1CDgZ',
    height:
      'https://drive.google.com/uc?export=view&id=1W7mXQK6yTFUlCr6BLtxAw8zKcWxSyvq1',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1-I_OEhZpM5S54tsDq5k1vsRxkx3JEJYA',
    roughness:
      'https://drive.google.com/uc?export=view&id=12OaRot_C-xAHZprfxKdZFr5Pnw6Oi1K-',
  },
  PaintedStoneFloor006: {
    color:
      'https://drive.google.com/uc?export=view&id=1LPwYsTEqAIVu1I8YGdcqspmVGicAZa0g',
    normal:
      'https://drive.google.com/uc?export=view&id=1V2yDRH7UOq98Ynk1zuvsQj-EsKvny4qW',
    height:
      'https://drive.google.com/uc?export=view&id=1xEfL-LsrjDp2dyhXO6LWSZeFye1dYWyt',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1GACYvQZ_AqzjQe_39yrfGims81ESjV4Z',
    roughness:
      'https://drive.google.com/uc?export=view&id=1eABpVotvr1NDeJRSeLcmKkMklFeCldNZ',
  },
  PaintedCoins001: {
    color:
      'https://drive.google.com/uc?export=view&id=1Com3q-ykik1hcqfSwjdv9Zi3NQ6FRb-F',
    normal:
      'https://drive.google.com/uc?export=view&id=1c55wUmBzAfWzWnf_cuiro1TfxYvb5tXR',
    height:
      'https://drive.google.com/uc?export=view&id=1GdaMTpAeVyoUssOkgfeIBGADAhLzTdsz',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1ihk8O5ZfZ53QLKVokcrvVZbfue5QRycy',
    roughness:
      'https://drive.google.com/uc?export=view&id=1hS5Nr1TVyt9eMPKG96-Zs1CD2kpSuEGD',
    metalness:
      'https://drive.google.com/uc?export=view&id=1tmdwC0LpZYUGreGp2W2t7TYXccleXu2e',
  },
  PaintedWoodPlanks002: {
    color:
      'https://drive.google.com/uc?export=view&id=1V2i9qqM7jRp2hoYBdG7p2Xm78G9Gnbi0',
    normal:
      'https://drive.google.com/uc?export=view&id=16hRWjRroMjw0uFUkWq_1iOJ2_-X9OUfa',
    height:
      'https://drive.google.com/uc?export=view&id=1yfUkkMmsBICe8TWf57dYNP1mEKeMe6ZD',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1wYbDfiFZmm4syI43Eot6BUtD6b7F6lql',
    roughness:
      'https://drive.google.com/uc?export=view&id=1K_tzAoSb8GXAxEDrfB85iyDrzBKDZ-JC',
  },
  PaintedRoofTiles002: {
    color:
      'https://drive.google.com/uc?export=view&id=1ndjvgHaugjAGXF2KRua7__lgQro2uidz',
    normal:
      'https://drive.google.com/uc?export=view&id=1dhODD_DwZhNhvHJeEPkrtVIlrwhHD3Wq',
    height:
      'https://drive.google.com/uc?export=view&id=1bZbUPeGx7H6b0n8dIgE2JRTeOqnczVGk',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1jgDEjbdNIFWc_yVX3_T1mJ7uGnioMtlJ',
    roughness:
      'https://drive.google.com/uc?export=view&id=1LnwrgZlrprS4LQRm5Gj5C6hi9UdpMjuc',
  },
  PaintedRocks003: {
    color:
      'https://drive.google.com/uc?export=view&id=1F0i7Igd7UIICddFMg9LCUMV6vAE1VJ1d',
    normal:
      'https://drive.google.com/uc?export=view&id=1VxZmh7XWb7FRYZELh9nwTdBQQZfWaoBT',
    height:
      'https://drive.google.com/uc?export=view&id=1I84Yxva5bWiU8gHgn4-yNsFJzLZXABgb',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=13_d8vNmk3GfiDLdg4W9s-bIRl8m4YoEG',
    roughness:
      'https://drive.google.com/uc?export=view&id=1vmSdet87amqcKI27D7U_eHl9yzT1oCDf',
  },
  PaintedStoneFloor008: {
    color:
      'https://drive.google.com/uc?export=view&id=181kONqipQuOxj1QsTLxj-Lq-2dAbAWJD',
    normal:
      'https://drive.google.com/uc?export=view&id=1K78ikIKkYrtL372peTCBd0MSb77yn8Gp',
    height:
      'https://drive.google.com/uc?export=view&id=1GW0wVy5iLScbj-lKiAx5roClwgGaRfpy',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1H_CDtoRn4dcPXwWxulKqDAV6N707OxAA',
    roughness:
      'https://drive.google.com/uc?export=view&id=1oCaLxCfqXhnZOIqZs7K68D6ak81LNQ0y',
  },
  PaintedRoofTiles001: {
    color:
      'https://drive.google.com/uc?export=view&id=1aR6dtUMBNXS4ks7SX3NYUqyruZ8cY5pc',
    normal:
      'https://drive.google.com/uc?export=view&id=1TDz_7KO70Fh7DoUtzbwG7NN5aPlRmNdA',
    height:
      'https://drive.google.com/uc?export=view&id=17_dvuHEumJ1X2wao1oFem--c22kWX3oa',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1vyo33DcG3PfTfLDzinv97IxpzkpNSHxj',
    roughness:
      'https://drive.google.com/uc?export=view&id=1qH0H3M0mRelaThNN7jyTMPWRutx17rOc',
  },
  PaintedGround002: {
    color:
      'https://drive.google.com/uc?export=view&id=1xpcUSiGpQWr2jG5W48M5JTOGVhyPCysK',
    normal:
      'https://drive.google.com/uc?export=view&id=1Ga3nAPTx_JyH16B3sdIzBMiSTe5oenZw',
    height:
      'https://drive.google.com/uc?export=view&id=1gYV4uiiY0yzbszZcx6mUwV7D8OgQhpCJ',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1MOgW3VQq56i775UmqTNFeJ8bcp-4rgFZ',
    roughness:
      'https://drive.google.com/uc?export=view&id=1kXsKmdKdjhXaXiTS1bAPPiaUmkmTjwsj',
  },
  PaintedTiles002: {
    color:
      'https://drive.google.com/uc?export=view&id=1RkZHCL5OTq63KKK31QftEbx_cayhe81E',
    normal:
      'https://drive.google.com/uc?export=view&id=1Td6FONwVufuZlKlU9BOHOUcOpixB_ayA',
    height:
      'https://drive.google.com/uc?export=view&id=140_yJphW3e0ZjbBi6tOFkYK81HKElz2-',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1zGxSCsdZ4jcMtUyZTG9USRQk_kbu6z4X',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Sr1lox8zTydAi2-pUb_2e2N_dhCtyb6E',
  },
  PaintedWoodFloor001: {
    color:
      'https://drive.google.com/uc?export=view&id=1CR3JwwknFUfUq-qnMNpNszHXk2L13L-L',
    normal:
      'https://drive.google.com/uc?export=view&id=1jqrMWo1glNNcqREHSyO63FvkRZ1wuF_D',
    height:
      'https://drive.google.com/uc?export=view&id=14qendcNzdgYMRDpdavkFEpU2X7M3xLRm',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1vBbImb1K3OHWtezx9DRDUZz_bQffJkd-',
    roughness:
      'https://drive.google.com/uc?export=view&id=1DOgPKedQOuGq4j1_ojGQKxQrfMB9uRkC',
    metalness:
      'https://drive.google.com/uc?export=view&id=1jPuVPwStcNHo5lGIyb_Bae0dPgH7oai-',
  },
  PaintedWoodenRoof001: {
    color:
      'https://drive.google.com/uc?export=view&id=1LvtWinP6GcOyG7KlXcTD8SmxVknQCcT0',
    normal:
      'https://drive.google.com/uc?export=view&id=1HmpuSHl6p0Swg71mWJ5b1IgFaNguD-Gf',
    height:
      'https://drive.google.com/uc?export=view&id=1W0iDr2wgYcwlfJWMd5qpk3dz4JQ1ZN9F',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1o4dfVOkSxXxMdMfQQ6bj4cvfYIXbXKQY',
    roughness:
      'https://drive.google.com/uc?export=view&id=12W8OingPO4712_aH1ndz7WeN9OMzBRPQ',
  },
  PaintedTiles004: {
    color:
      'https://drive.google.com/uc?export=view&id=1WN10aXWZ5kcXFGul3VLIHGVF8t34AoX7',
    normal:
      'https://drive.google.com/uc?export=view&id=1Hl8UqF9n9nISKXPAgeeTxJF1DH7vwBeE',
    height:
      'https://drive.google.com/uc?export=view&id=1woo5C40lTNl6QwOmIvzOcHtmJ6rzmKsL',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1StrBZ7gBE0gv2EiPelYVlJab2sODW1sI',
    roughness:
      'https://drive.google.com/uc?export=view&id=1RFkE3BuQyBn2Cyuk88mdgLUoSxbqLekP',
  },
  PaintedStoneFloor010: {
    color:
      'https://drive.google.com/uc?export=view&id=1kiZSxvihfh4l8L1q4SyWfIjfwXUBdBlg',
    normal:
      'https://drive.google.com/uc?export=view&id=1Lc21hzlV6gTGOKPWqPMwsbAzpl6fbQgi',
    height:
      'https://drive.google.com/uc?export=view&id=1SwDXH6eHOowcJBfd4zQ5xiKoL2bQ0flE',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1k7aHNkbOqufeUHn9KtlBOw8mZm5eNAE5',
    roughness:
      'https://drive.google.com/uc?export=view&id=1uiz-bOApMQOrNkBheKYxsWwZmZhsuFBj',
  },
  PaintedStoneFloor009: {
    color:
      'https://drive.google.com/uc?export=view&id=1WJGwvTGWPDsS-ar75amfkXMKyFvZitwr',
    normal:
      'https://drive.google.com/uc?export=view&id=1KLEAwSc_Cew71_pW6eUszZ2q694HKU3V',
    height:
      'https://drive.google.com/uc?export=view&id=1GXX4mVFj7s5nya0VP657a1JxuzSjf0R-',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1_IflRTLUd5LVOJiglWtz4WHF8GklLMdV',
    roughness:
      'https://drive.google.com/uc?export=view&id=1gCbqyWIcpubPYPg42T3mSOqmeH5-WwMa',
  },
  PaintedTiles003: {
    color:
      'https://drive.google.com/uc?export=view&id=1YTUFKcmLDXMfwFBiukq8SalVkzSIAlCx',
    normal:
      'https://drive.google.com/uc?export=view&id=1U3z9uPKtMSTKKSINI--VCEWgj2SR7Iji',
    height:
      'https://drive.google.com/uc?export=view&id=1pP9tkutkwM5SbPerYMjzCAIMvwIeb1sn',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1IXlRe5DHFv4jbZvMDm5Y-_DggXs2cd9X',
    roughness:
      'https://drive.google.com/uc?export=view&id=15U99tfXkbO-OkZ_HcQlOsvMmUVMKpdsD',
  },
  PaintedThatchedRoof002: {
    color:
      'https://drive.google.com/uc?export=view&id=1M0_qzCz_WkSy5nIr1FYVupTla-muQ5Yo',
    normal:
      'https://drive.google.com/uc?export=view&id=1hpRz608oiwzfrosbz4EC9ezGIAYHOQsV',
    height:
      'https://drive.google.com/uc?export=view&id=1f41iObpbvck5h7MRUL-6VPxerHoIpH1W',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1FfDIH0RwACwqn_fPcbTkKf0F3gouU3sR',
    roughness:
      'https://drive.google.com/uc?export=view&id=135gjIVyb3_hWBnhg-9_iM_Mr7eJ9AsKy',
  },
  PaintedTiles001: {
    color:
      'https://drive.google.com/uc?export=view&id=1E7geWGEUiZFYVZUL9ZeY7kCCb3MKeT_b',
    normal:
      'https://drive.google.com/uc?export=view&id=1PKK4r0Tncs5IT12DBrB7Cqlk2kQ39qqO',
    height:
      'https://drive.google.com/uc?export=view&id=1wsn6x9Fejrtz3wIFYrkmC694mQzhZ0e8',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1gSlSnnuftrX65IRA2LJ5DeNit2S4txSY',
    roughness:
      'https://drive.google.com/uc?export=view&id=1lF9-vDZ6r0BP3cTIUs870nENDcz20bIy',
  },
  PaintedWall002: {
    color:
      'https://drive.google.com/uc?export=view&id=12V1etoapD-hQ43I5V31I0VtOFPymdVlT',
    normal:
      'https://drive.google.com/uc?export=view&id=1-BhzdrWTwJYyEeFcbLLsoTzCwEfZajpE',
    height:
      'https://drive.google.com/uc?export=view&id=1DTkTE4rPcUW0gEU1LpvCpBBfYUQNnQUB',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1-3NrtMLr6-qMQZnbCOCDLXgwwFFpXOeC',
    roughness:
      'https://drive.google.com/uc?export=view&id=1MfsGWfbwiEzqLH0X5bkUYBN0x4xHl46n',
  },
  PaintedWall001: {
    color:
      'https://drive.google.com/uc?export=view&id=1CkCC-uLzBVlvgrPV2Mjy4oWO6lqgeotX',
    normal:
      'https://drive.google.com/uc?export=view&id=1gjJU2z9R3rW3J60JgGGjrlp_4oNTE8QS',
    height:
      'https://drive.google.com/uc?export=view&id=1RWkqSLh4tVG26ny27ugfJPX2vyV-oybF',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1mOed5_ODAVp2mWASIqNeW5NRcRxkouaP',
    roughness:
      'https://drive.google.com/uc?export=view&id=1_j7RCPIC1WdnZBrq2UiIAL5234JAGFjV',
  },
  PaintedWoodSiding001: {
    color:
      'https://drive.google.com/uc?export=view&id=1FfYADAE59pL9k-HWPOuQvHgf6TLMGAN6',
    normal:
      'https://drive.google.com/uc?export=view&id=1Udj7VPrl7PLpEqVZVVcKdnvMKTay0hbW',
    height:
      'https://drive.google.com/uc?export=view&id=1RCTnKMMxtgFeziKGywLaYgt9Nv1gxyDk',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=12kwZgPrbU-P_9ikw2XBtvxgoTdyw5fmI',
    roughness:
      'https://drive.google.com/uc?export=view&id=1pzewTFoKI1ovlGJeSthj44_prb96WsK8',
    metalness:
      'https://drive.google.com/uc?export=view&id=1_GqJrkBjaMQBXAoZ1mJGduMZUXpg8yiH',
  },
  PaintedStoneFloor004: {
    color:
      'https://drive.google.com/uc?export=view&id=1iRtcQLffE9iCPIWFquGyoiHSzo1nk3kb',
    normal:
      'https://drive.google.com/uc?export=view&id=1zggSbpP410A2IaI83oI7xkOwQxWlR0lT',
    height:
      'https://drive.google.com/uc?export=view&id=1j3alNxJa0ayiFvK3-ZUpfK75oqh_xNma',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1bMxz8v8K_p8HedtvMctqb4rans4eHfWm',
    roughness:
      'https://drive.google.com/uc?export=view&id=13cNovFPaFNkgl-Yndxv91ToHPaEoBxFi',
  },
  PaintedTerracottaTiles001: {
    color:
      'https://drive.google.com/uc?export=view&id=193xtFQbJT7kcl4nBNE0Q6TCEQ68sNu35',
    normal:
      'https://drive.google.com/uc?export=view&id=1nEPPQMSAB7GQ-OSk-dCZnh2FzoLVrDZw',
    height:
      'https://drive.google.com/uc?export=view&id=1ZxtsC-nYzt4XeQl9nB4mrcWoOl_cPkrm',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1CBTZRfEtG2X82RwocGlpEfkXHdHZV5fY',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Y6EckUmdMtim_Cm8LufjWG_OPRQW3Net',
  },
  PaintedStoneFloor002: {
    color:
      'https://drive.google.com/uc?export=view&id=1JdBz2QGd97e4ki5Chim89WDZCCPh6WqQ',
    normal:
      'https://drive.google.com/uc?export=view&id=1XQIUg_1Oqkfv_YlWU1EJ4s10IPYCc7mk',
    height:
      'https://drive.google.com/uc?export=view&id=11d0OiAEjzmHef5sOZ9_mTWZa86LDUgql',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1kUIFIBG2mREHnZuVXgoTCIhtHPLUA8TF',
    roughness:
      'https://drive.google.com/uc?export=view&id=18R1qAwb6hMfCjc4ZyL6Pki-9Jh4dg9NX',
  },
  PaintedStoneFloor003: {
    color:
      'https://drive.google.com/uc?export=view&id=1UBzwrkrKO9tUNTCpYcROnPNSNLszTx4G',
    normal:
      'https://drive.google.com/uc?export=view&id=1QrZzoccj_FJ95XodBsyxCUeqOgJaRD0Q',
    height:
      'https://drive.google.com/uc?export=view&id=1SqWvo-EW9_OGiy7EDQ1kF1tqcHRgRv3A',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1O-Tjt7LZJKK_bkAZ1KsKs-8WpSJL_8IR',
    roughness:
      'https://drive.google.com/uc?export=view&id=1uJMF7AzH45GhwwdKGU0xKNxVBVVoWCxp',
  },
  PaintedThatchedRoof001: {
    color:
      'https://drive.google.com/uc?export=view&id=1LVZtjCex6PzFbVJqrXAGa50dDsXeMEcv',
    normal:
      'https://drive.google.com/uc?export=view&id=17MuMRLwfigLHNIR_iQ7mqwyv0EdWmbW7',
    height:
      'https://drive.google.com/uc?export=view&id=1nhsH61EqzhIJkKXHHFrsKO_Bw-nBOhU4',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1OEHPPDDELVvao6gK_2kCKB4djOHeXdtx',
    roughness:
      'https://drive.google.com/uc?export=view&id=140TmPd-j-sawIuiNOpLDoWbRfylvoQgz',
  },
  PaintedStoneFloor007: {
    color:
      'https://drive.google.com/uc?export=view&id=1uyMb6W1WMzgLmwq86kytWeiJP_FZvThx',
    normal:
      'https://drive.google.com/uc?export=view&id=1RA1Ki0hMJXLk8paMWyyaCnWrhq1mUaDm',
    height:
      'https://drive.google.com/uc?export=view&id=1s-nufS21RhWr9UXKKa-C1pdHM-HoYPTl',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1L0gjzZaqQ9YP_9oUnkmlGnJM2Du9mZt6',
    roughness:
      'https://drive.google.com/uc?export=view&id=15GrGVpAQNJp_MQqkwyABBRMiu9Q4-P3t',
  },
  PaintedStoneFloor005: {
    color:
      'https://drive.google.com/uc?export=view&id=16AMHUEBLuLNaK1VBfavYY907QcmAPQnF',
    normal:
      'https://drive.google.com/uc?export=view&id=1PgOk0ypQiN3iui9da5Eov_kfHXwc0JZG',
    height:
      'https://drive.google.com/uc?export=view&id=1dhBz8Nmvz9PMvmxVzpZT-kKw_Q4wBE_f',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1ifaTtTg_x9JW9Z8g0l6FLOQh7-Qfj6al',
    roughness:
      'https://drive.google.com/uc?export=view&id=1GZn9rH0k6zhk9UKExpm6qOSfx2vikbw9',
  },
  PaintedStoneFloor001: {
    color:
      'https://drive.google.com/uc?export=view&id=10wEMOBh0eoTEuziBMTGzKcD3whonEC5k',
    normal:
      'https://drive.google.com/uc?export=view&id=1YkD-iWUYPtW0ouNNDfjt1Uu08JPzkkJ6',
    height:
      'https://drive.google.com/uc?export=view&id=1ttCrMXuJ3kO-DAER9sUhsrL850Esac5O',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1W6KiIHQgSZewDoxQPQWMl11DeufzuEGp',
    roughness:
      'https://drive.google.com/uc?export=view&id=1zuJ_4eDb4ExAfQx9EC2Zrvp5ek_43jhU',
  },
  PaintedRocks001: {
    color:
      'https://drive.google.com/uc?export=view&id=1Z0hR4UhThdYe75LOUvEanyoXmZb4_xu4',
    normal:
      'https://drive.google.com/uc?export=view&id=1p-r7m4P1GYyOMGd3pav4OrF8RKKrQ1QL',
    height:
      'https://drive.google.com/uc?export=view&id=1nI1cLGD9OAP-CQBTRcGq17x56Jvq9SFe',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=18zHstcO-htNc8TcVYjFNq8ASIdWhKjMU',
    roughness:
      'https://drive.google.com/uc?export=view&id=1-p5t0lgCRgvtCxGKTactKpiVh0KEOF6r',
  },
  PaintedSand002: {
    color:
      'https://drive.google.com/uc?export=view&id=1wXmmIbV-pQqTQRoAHKYbPrTzEjTsTVSR',
    normal:
      'https://drive.google.com/uc?export=view&id=19XrE9fY2cCAQUXBFzS9qcjXaad7AE-bs',
    height:
      'https://drive.google.com/uc?export=view&id=1HYM4qXScjxdACJ1bSeQqRAWpo08ZlgPn',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1BOSlSbPm76CYWstTwB6mVIzA5CxtldYS',
    roughness:
      'https://drive.google.com/uc?export=view&id=1sH0Zw7fOwd0Zg7HxfVgdYNE1bueYLPZg',
  },
  PaintedRoof001: {
    color:
      'https://drive.google.com/uc?export=view&id=11UM11O_GnYuWsoWQGBCEqrgTUJrSRpts',
    normal:
      'https://drive.google.com/uc?export=view&id=1_YJEiZgl__RH21gyz5rcpIhP6cXbhzel',
    height:
      'https://drive.google.com/uc?export=view&id=1wlEFWDjKdvamjew48h2kOpIGMX3l-b7T',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1mXnDEZxBWpEJK1P9q6i2ikbYmDkdJPbE',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Okj9EnwAQn8WostEww1GEmaCOdDnuJkr',
  },
  PaintedRocks002: {
    color:
      'https://drive.google.com/uc?export=view&id=1FG6t2__ZrpcEuWzH0xEmCj4h_dlwm4jr',
    normal:
      'https://drive.google.com/uc?export=view&id=1-kGQfBFzpOrVV_Vi8TrFNv2sgm18dP3Q',
    height:
      'https://drive.google.com/uc?export=view&id=12874FsqlG4qitl9OaxtmoRu3mWqOx2Un',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=13ah765W-DIO3paXBbap7ZCKFbeCOrCPO',
    roughness:
      'https://drive.google.com/uc?export=view&id=1RT96ROCUv_oeI6qMhdhoipwFMW9HTakZ',
  },
  PaintedStoneColumn001: {
    color:
      'https://drive.google.com/uc?export=view&id=177h8vsRBLZQjvve45YBhl2-o7sKP1Z22',
    normal:
      'https://drive.google.com/uc?export=view&id=1XM2hx1dnvCZL7Z8vcWK9kjsYijhuw3AF',
    height:
      'https://drive.google.com/uc?export=view&id=1gVEEO4fxYnDkXbQHZBs2rhO1gJJo2L8Q',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1BT0h72mzwOA4hzsmfsSbiPH4g1OrwD04',
    roughness:
      'https://drive.google.com/uc?export=view&id=1sCrg79sbTat9pNubaZJPd2Mfri_kFNvI',
  },
  PaintedMetalGate001: {
    color:
      'https://drive.google.com/uc?export=view&id=1fXNSwfBErGSgyT4460raSUhYu9zggK9L',
    normal:
      'https://drive.google.com/uc?export=view&id=1UMtAZKSUm_KlzDfR6_qhA0l7LL0V3jvd',
    height:
      'https://drive.google.com/uc?export=view&id=1HCRzPqjeEj__NXaYqSz1l6U6KHLm5jG3',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1NGugHmDO4OEIxuoxH6qt7jJ6-jyaPWGv',
    roughness:
      'https://drive.google.com/uc?export=view&id=1fCZwkFouDSaA8-KBL2FJDUTAQlWR1-cF',
  },
  PaintedGrass001: {
    color:
      'https://drive.google.com/uc?export=view&id=1wG-5CQcm1qqsxi47ZWrghCepH4Ec0Bgq',
    normal:
      'https://drive.google.com/uc?export=view&id=17yArwqYbi7QLLpQM1fTvhVoDTZPoQhrq',
    height:
      'https://drive.google.com/uc?export=view&id=1eHy47tpZbwYMzCQkOD5PaONtH7JwyV_g',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1dLx09BBImRvFKWF1yglaQYGT2ngO0qmy',
    roughness:
      'https://drive.google.com/uc?export=view&id=1OHWyZlEEQaA11TiiiYORnpzV1igkVAAP',
  },
  PaintedLava001: {
    color:
      'https://drive.google.com/uc?export=view&id=1kh-jtAcqnATGqztz5wNE0aiIhgmvq_8K',
    normal:
      'https://drive.google.com/uc?export=view&id=1J8Ruwg1uIVbgdfN4TNeZUuXPcPW-f4Tw',
    height:
      'https://drive.google.com/uc?export=view&id=1LRa-OfRCgoE3uHHU3I95G6XjI9u5GAMD',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1r_GiMJnw_nq354OFHwXe69FQK-qyLiqA',
    roughness:
      'https://drive.google.com/uc?export=view&id=1D4FUsoAXl5zwM08AOBz-KT3RjlbSZESD',
  },
  PaintedHair001: {
    color:
      'https://drive.google.com/uc?export=view&id=13olSzc__DNdZSv5h61PrYALpHGRrkQpj',
    normal:
      'https://drive.google.com/uc?export=view&id=1xqzXsjC02apm7G3pkWNRPQ2qDify5GLh',
    height:
      'https://drive.google.com/uc?export=view&id=1U1-Nvxu2jXByi9QcPPBZUaKTP_KVuQLv',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1JZb_bGqPeeWT6G3s4EMa3lLXTL5u06Rr',
    roughness:
      'https://drive.google.com/uc?export=view&id=1y68UVgA0Bfb90V4AWUV7GaKu20ROgrdd',
  },
  PaintedLayeredRock001: {
    color:
      'https://drive.google.com/uc?export=view&id=1tXLLKzM1kqKE0PG2kWT4JrSSbu2dZBPs',
    normal:
      'https://drive.google.com/uc?export=view&id=1Y-N_GatFpjSdRwPsvps5VA_8b_902H4F',
    height:
      'https://drive.google.com/uc?export=view&id=1GOA2hTMqZxB2X3AmyF1rQyWXzooEr40o',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1Q5y-By6mN9TDrF2QPclBUkxbZDBJV9ML',
    roughness:
      'https://drive.google.com/uc?export=view&id=1LHc3GpY73-TXr0ukWGry1fkeDOQ9idHS',
  },
  PaintedLeaves001: {
    color:
      'https://drive.google.com/uc?export=view&id=1sBw8EiSVsPZ5g7JVyWU3WR9KBrbjdtYM',
    normal:
      'https://drive.google.com/uc?export=view&id=1UFKkg4hWKXVmd57MLPwYuSSchWvntcpd',
    height:
      'https://drive.google.com/uc?export=view&id=1iAVc6nvqdfwaGpxpsUodK3lqviMqQ8Dv',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1c6N4vMUJbbgC5erU-2f2Szu9zb3pL8uc',
    roughness:
      'https://drive.google.com/uc?export=view&id=15QlyiR1hv7pn9t1UUN5gM2RitOB2FGVh',
  },
  PaintedGrass003: {
    color:
      'https://drive.google.com/uc?export=view&id=1GW9IqLFIT6sLHUrLuT3GZpmLPbmIIP0V',
    normal:
      'https://drive.google.com/uc?export=view&id=1bch8q3x03PQkefBRXK-RQ0LwEi0iT35E',
    height:
      'https://drive.google.com/uc?export=view&id=1zmGS8E0IVOgK4smLoMxpxFtSzUaujcRB',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1rjYtPM9SG0h9-zFXVOrrS6RW0rzFswIx',
    roughness:
      'https://drive.google.com/uc?export=view&id=1ET3QXuWAoGICdAUjHJ7FyGu56PjfzypB',
  },
  PaintedGround001: {
    color:
      'https://drive.google.com/uc?export=view&id=1RPZ0RQKOrLJxTZRin4DIPz09FF3gqNd-',
    normal:
      'https://drive.google.com/uc?export=view&id=1-xHnhYDxIUsaJvTo90R71lS-a5tkB4Y6',
    height:
      'https://drive.google.com/uc?export=view&id=12Txv5KJBqc2wdgLsqcnkXKWoDjRjUTXb',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1zkoe585KmYkqMrCAPTaFcxzcwU5CFYHo',
    roughness:
      'https://drive.google.com/uc?export=view&id=1A7u7uswbBsHSqETh4S0LJgOMOnBaUkEn',
  },
  PaintedCrystal001: {
    color:
      'https://drive.google.com/uc?export=view&id=1zaQHF4yli8MT_KVeQdDfmS6XSAHG6rtr',
    normal:
      'https://drive.google.com/uc?export=view&id=1rjtPb4gwFRCqfaiXYIrNjRAxJDDVHlH9',
    height:
      'https://drive.google.com/uc?export=view&id=1rf3kBpdBu7txQZF3pN_nUg6axZ6ZNBBM',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1pH9y-tr8Ut1Wf4EUVya9-cJ6kf1JL36n',
    roughness:
      'https://drive.google.com/uc?export=view&id=1XG3OEFECiaSx9KJq3SS82kOL8MYUT2E2',
  },
  PaintedCrate001: {
    color:
      'https://drive.google.com/uc?export=view&id=1EE3n5qXbMNwIgrLC9N2pXQJFRpFUsQi3',
    normal:
      'https://drive.google.com/uc?export=view&id=1ATZwt2DRXukmJJb5ZaUPxayfMFX9BO-1',
    height:
      'https://drive.google.com/uc?export=view&id=1zkjl56AcH2vm6NPd1y583LyNio0Ijmu8',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1pS1dohjjxf-6ck29RRxHHDBzuL4seRyF',
    roughness:
      'https://drive.google.com/uc?export=view&id=17kJdFNbhzVtCBjlI-5Q-DDmgazs2QyEA',
  },
  PaintedCliffRock005: {
    color:
      'https://drive.google.com/uc?export=view&id=1WfclzT1pLkdgZ6MVIeys2Pdik-e5U8q_',
    normal:
      'https://drive.google.com/uc?export=view&id=10TlJ4L9mjZi4dW8mhUZWz4ozdVRTJPg4',
    height:
      'https://drive.google.com/uc?export=view&id=1urDfhbVzx8oFHX_qh_PkPvG3qJc83mxD',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=16EY6R_l1N8XSQqyMGvuG_pXxt9Gq3EO_',
    roughness:
      'https://drive.google.com/uc?export=view&id=1wOyf8CabAgTfzbUshgs7UpkNMFSvu2JI',
  },
  PaintedBricks002: {
    color:
      'https://drive.google.com/uc?export=view&id=1ayfKxrShkgmeK7ryuAAc0vheJFXRPOsi',
    normal:
      'https://drive.google.com/uc?export=view&id=1BW1dx4MUuPqrhd7EAitgZtr9NIYhgf6q',
    height:
      'https://drive.google.com/uc?export=view&id=1z0gS347SEQSaT8tRWYpaHijgmN92dDIx',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1itb1NQTpw5QPfDkQ2eWSsSHbh2r0FplY',
    roughness:
      'https://drive.google.com/uc?export=view&id=1CMxQpYqE7sCSj_S8EbbBRx8UN9TTYg_d',
  },
  PaintedBricks003: {
    color:
      'https://drive.google.com/uc?export=view&id=12zo1DE5FxRePjXrgtjrgjrDTmz0aXwX4',
    normal:
      'https://drive.google.com/uc?export=view&id=1IPy5PU066kYUbozvG24c0sLO6Ap4WLsK',
    height:
      'https://drive.google.com/uc?export=view&id=1pX6E6sf725AB47AELxxfaVu90lkr0K6i',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1dOfVIkipPrWZXnK-tveq6_hagOCXyh2y',
    roughness:
      'https://drive.google.com/uc?export=view&id=1cLm6X7triAaWIzFr7uvfNhsd2L69fKoP',
  },
  PaintedCard001: {
    color:
      'https://drive.google.com/uc?export=view&id=1gvQx5-_f3uwRfLpqQYTIbBnhUk-QdIZ4',
    normal:
      'https://drive.google.com/uc?export=view&id=1En7fMp9op6l_fzXlUP8auB-fEv-D0zY1',
    height:
      'https://drive.google.com/uc?export=view&id=1Lj6zIQ-6EP7WIumX2CLhReBS5AbGzg_r',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1dGqQ0MFfiRQZCbRynPk5x-Yq2-rxY2df',
    roughness:
      'https://drive.google.com/uc?export=view&id=13q8UYBk6gXt2eYXlMTpl6sUa3uPxKwL_',
    metalness:
      'https://drive.google.com/uc?export=view&id=1M-ZkMor71x9KFH2MskMZ-okFwk7MczjU',
  },
  PaintedCliffRock003: {
    color:
      'https://drive.google.com/uc?export=view&id=13ZNbybp-ARbmHkMFs-xzWHMQhcKe1H_3',
    normal:
      'https://drive.google.com/uc?export=view&id=12H_yPL8nM1zFOSmcYFg9dnYRgh3Pnz0o',
    height:
      'https://drive.google.com/uc?export=view&id=1Z5jPhllp7qbjs4ZEpKDsElTstVuIQQVA',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1-ThDurPjp2O5Rr-1SqlXMVgPFOv5MGOs',
    roughness:
      'https://drive.google.com/uc?export=view&id=1FRVtf-GkiyOZAQx4NZfP73nFelJZ3p4T',
  },
  PaintedBricks004: {
    color:
      'https://drive.google.com/uc?export=view&id=1nrpxk_FkNg3Qzu85dqqr7CX-JyfvYz6u',
    normal:
      'https://drive.google.com/uc?export=view&id=1fLb6ckOspYPt0zTUsbaZnTn9784R87c4',
    height:
      'https://drive.google.com/uc?export=view&id=1MLfQnhAA00LNZB8_TzPdiutJEoKGZZCe',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1Yz0U52luF_Ux-Jr6xVJ1xO53ejrQR9LQ',
    roughness:
      'https://drive.google.com/uc?export=view&id=197p5a2Dlw-QU-u51jOobSLFBZ5S5XQkz',
  },
  ArtistBricks001: {
    color:
      'https://drive.google.com/uc?export=view&id=1NIo_iOz-RTRJGwsYS-h8Y5En0pYijJMG',
    normal:
      'https://drive.google.com/uc?export=view&id=154RbW2M44m5LuCkCNbN0I7UOQvstPpJI',
    height:
      'https://drive.google.com/uc?export=view&id=1RbVXcNm7wnPpAsTinmnev3kRgpd0vrcW',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1icAg7w1bFC92hC1gr5bkplpDJP_ASiTE',
    roughness:
      'https://drive.google.com/uc?export=view&id=11dAR1ct3trzPHKPtTaPOgSHFoRQ1_h2o',
  },
  PaintedBricks005: {
    color:
      'https://drive.google.com/uc?export=view&id=1UgERL_eYqJUIytA_MZmMU_pljpQskEuN',
    normal:
      'https://drive.google.com/uc?export=view&id=1fXIIzU5XACIaIalTYDwoM1wQAigqyex8',
    height:
      'https://drive.google.com/uc?export=view&id=1QWuUJnULjWU1qjjivA-C0zAQ3R0Zv2JX',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1m8YRlXczynDtFbRnSAarQNplyNIm6KU2',
    roughness:
      'https://drive.google.com/uc?export=view&id=1DdFkHQDPJRrhpSqLAXuA3PflDC24liRd',
  },
  PaintedWoodWall001: {
    color:
      'https://drive.google.com/uc?export=view&id=17513kW-zU0W_ZVn_04PVfdZwiT7SGrx1',
    normal:
      'https://drive.google.com/uc?export=view&id=1hj2SJdTHc51Mla4kL_Qx5v7napFIVpEl',
    height:
      'https://drive.google.com/uc?export=view&id=1Gc1LoI6bXqKYFtweyI-mJ0ChzAPvwaqr',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1E6ht2FbV8VXXWpdXUc7R5qW123WcDX_K',
    roughness:
      'https://drive.google.com/uc?export=view&id=1Xh_HNJuAMx20445nC_OXvE-JhuHRwngA',
  },
  PaintedWoodShingles002: {
    color:
      'https://drive.google.com/uc?export=view&id=1-ukMv04jTEJ7jCEBUg94vnsllPrKKf1w',
    normal:
      'https://drive.google.com/uc?export=view&id=17iAJy0deHFcthy4NeUbafkuOvjCNsd_f',
    height:
      'https://drive.google.com/uc?export=view&id=1gkdFyoko7Wpx4vzOwsrggW20sT6LWQ-V',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=10DH-S-MSAUy1BC-U9xMSEWl8emVrQuVb',
    roughness:
      'https://drive.google.com/uc?export=view&id=1J-sQ_hrLgjNjsB4IxwTJZUV0t8hkDznE',
  },
  Paintedblocks001: {
    color:
      'https://drive.google.com/uc?export=view&id=1yR_2DAIWzrbDTMa8uM-CeGBxqP1fkdmy',
    normal:
      'https://drive.google.com/uc?export=view&id=17EmnGNM__vIkpYbWV1rqKW7XZ1Hj-n_N',
    height:
      'https://drive.google.com/uc?export=view&id=1ZfP1qldfchKIZtz6Tn8JVob_h37sHN3H',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1sLKJ3d-Fz2s_ydVAlVBBujV4qnHvZO3P',
    roughness:
      'https://drive.google.com/uc?export=view&id=1vJF6DyQ-8lDMrs3_glWRN0LCDjxVjTIl',
  },
  PaintedWoodPlanks003: {
    color:
      'https://drive.google.com/uc?export=view&id=1IbN5Lwsgb8tMViFXEK0mKU1I7VfDBXGt',
    normal:
      'https://drive.google.com/uc?export=view&id=1XRzgD_lqLoV2OqNp1nistA9wikz9S15h',
    height:
      'https://drive.google.com/uc?export=view&id=1JkJlnPlQkpXY5zzwDhAcdhZb8GltUwul',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1ySd8USnYf1MiOQwK64RiZxNTvuft67t4',
    roughness:
      'https://drive.google.com/uc?export=view&id=1ehEVzU1mvWzN_Sr_OFdG1s0Sl6dL19AQ',
  },
  PaintedBark002: {
    color:
      'https://drive.google.com/uc?export=view&id=1SFnRNeu4Q5xVvLcqhxlQBgk3Viv_CG-d',
    normal:
      'https://drive.google.com/uc?export=view&id=1zZqi3gzIlSoZk-ghdV9FAv0k0YNoxGO8',
    height:
      'https://drive.google.com/uc?export=view&id=1NFJ9OZt9J7rWpaLv55gXqcnidJWARFZ0',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1xCemCYIV-NLKP6Dr1GYk_L1YXyD2n_sw',
    roughness:
      'https://drive.google.com/uc?export=view&id=14tbSCtu5H-vC4hu7T2jDY1tZHJ4yH1ov',
  },
  PaintedWoodShingles001: {
    color:
      'https://drive.google.com/uc?export=view&id=1S6l5DuRqTTntGKjzYpoT3FZWWdsO0LZT',
    normal:
      'https://drive.google.com/uc?export=view&id=1uwC1U24CrQ_08lGQin8rryQN2HCnSoPE',
    height:
      'https://drive.google.com/uc?export=view&id=1atR4crAb7KoPIvZpNIGwX9D4v5gM_FxF',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1Ps3VE0IAx_1s5N5t6zWNjL5HeT7lQ3lr',
    roughness:
      'https://drive.google.com/uc?export=view&id=1U94Ko25PjbVC9ghtPoZfAojKjdn3Zr6v',
  },
  PaintedBark003: {
    color:
      'https://drive.google.com/uc?export=view&id=1i-mWxcYy11Do7cm8hXuHSl5QLFG9mHFS',
    normal:
      'https://drive.google.com/uc?export=view&id=1poXUM6MuXSAx9oqXZ-GPDoTlbxru8Jic',
    height:
      'https://drive.google.com/uc?export=view&id=1i7mAP6c9D_OcpGfwyiGKwqt_w9WGLcqt',
    thumbnail:
      'https://drive.google.com/uc?export=view&id=1F1yrIZKdSGnP9OCPrvO_MWsLTZxuILvc',
    roughness:
      'https://drive.google.com/uc?export=view&id=1fcCMyTNPicw8bfafu-szzXb6Nw2hjVDZ',
  },
  VoxelAcaciaLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/acacia_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/acacia_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/acacia_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/acacia_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/acacia_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelBirchLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/birch_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/birch_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/birch_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/birch_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/birch_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelCherryLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cherry_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cherry_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cherry_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cherry_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cherry_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelDarkOakLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_oak_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_oak_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_oak_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_oak_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_oak_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelJungleLog: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelJungleLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelJungleWood: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_wood/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_wood/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_wood/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_wood/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/jungle_wood/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelOakLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/oak_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/oak_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/oak_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/oak_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/oak_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelSpruceLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/spruce_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/spruce_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/spruce_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/spruce_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/spruce_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedAcaciaLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_acacia_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_acacia_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_acacia_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_acacia_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_acacia_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedBirchLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_birch_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_birch_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_birch_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_birch_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_birch_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedCherryLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_cherry_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_cherry_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_cherry_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_cherry_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_cherry_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedCrimsonStemTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_crimson_stem_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_crimson_stem_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_crimson_stem_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_crimson_stem_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_crimson_stem_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedDarkOakLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_dark_oak_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_dark_oak_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_dark_oak_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_dark_oak_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_dark_oak_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedJungleLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_jungle_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_jungle_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_jungle_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_jungle_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_jungle_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedMangroveLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_mangrove_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_mangrove_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_mangrove_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_mangrove_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_mangrove_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedOakLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_oak_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_oak_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_oak_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_oak_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_oak_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedSpruceLogTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_spruce_log_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_spruce_log_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_spruce_log_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_spruce_log_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_spruce_log_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelStrippedWarpedStemTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_warped_stem_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_warped_stem_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_warped_stem_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_warped_stem_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/stripped_warped_stem_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelChiseledSandstone: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/chiseled_sandstone/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/chiseled_sandstone/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/chiseled_sandstone/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/chiseled_sandstone/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/chiseled_sandstone/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelDarkPrismarine: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_prismarine/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_prismarine/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_prismarine/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_prismarine/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/dark_prismarine/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelHoneycombBlock: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/honeycomb_block/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/honeycomb_block/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/honeycomb_block/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/honeycomb_block/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/honeycomb_block/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelRawCopperBlock: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/raw_copper_block/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/raw_copper_block/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/raw_copper_block/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/raw_copper_block/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/raw_copper_block/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelPumpkinSide: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_side/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_side/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_side/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_side/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_side/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelPumpkinTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/pumpkin_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelCactusSide: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_side/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_side/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_side/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_side/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_side/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelCactusTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelCactusBottom: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_bottom/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_bottom/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_bottom/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_bottom/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/cactus_bottom/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelCrimsonHyphae: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_hyphae/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_hyphae/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_hyphae/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_hyphae/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_hyphae/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelCrimsonStem: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelCrimsonStemTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/crimson_stem_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelWarpedHyphae: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_hyphae/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_hyphae/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_hyphae/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_hyphae/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_hyphae/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelWarpedStem: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem/smooth.png',
    roughnessEncoding: 'smoothness',
  },
  VoxelWarpedStemTop: {
    color:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem_top/color.png',
    normal:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem_top/normal.png',
    height:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem_top/height.png',
    thumbnail:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem_top/color.png',
    roughness:
      'https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/warped_stem_top/smooth.png',
    roughnessEncoding: 'smoothness',
  },
};
